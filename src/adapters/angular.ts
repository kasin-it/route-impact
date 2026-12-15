import fs from 'node:fs';
import path from 'node:path';
import type { BuildModel, RouteAsset } from '../types.ts';
import { exists, listFiles, readText, tryReadJson } from '../util/fs.ts';
import { literalValue, parseJs, propKey, walk, type AnyNode } from '../util/js.ts';
import { emptyModel, htmlAssets, pushAll, routeToFileStem } from './common.ts';
import type { Adapter } from './index.ts';

interface EsbuildMetafile {
  outputs: Record<
    string,
    { entryPoint?: string; inputs?: Record<string, unknown>; imports?: Array<{ path: string; kind: string }> }
  >;
}

function looksAngular(dir: string): boolean {
  return (
    exists(path.join(dir, 'browser')) &&
    (exists(path.join(dir, 'server', 'angular-app-manifest.mjs')) ||
      exists(path.join(dir, 'browser-stats.json')) ||
      exists(path.join(dir, 'prerendered-routes.json')))
  );
}

function resolveDist(dir: string): string | undefined {
  if (looksAngular(dir)) return dir;
  // `dist/` or the project root: `dist/<app>/browser`.
  for (const base of [dir, path.join(dir, 'dist')]) {
    if (!exists(base)) continue;
    for (const sub of fs.readdirSync(base, { withFileTypes: true })) {
      if (sub.isDirectory() && looksAngular(path.join(base, sub.name))) return path.join(base, sub.name);
    }
  }
  return undefined;
}

/** Stable name for an esbuild output: its entry point, or its sorted inputs (component styles get their component path). */
function logicalName(meta: EsbuildMetafile['outputs'][string]): string | undefined {
  if (meta.entryPoint) return meta.entryPoint;
  const inputs = Object.keys(meta.inputs ?? {}).map((i) => {
    const m = /^angular:styles\/component:css;[^;]*;(.*)$/.exec(i);
    if (!m) return i;
    const p = m[1]!;
    const src = p.lastIndexOf('/src/');
    return `${src >= 0 ? p.slice(src + 1) : path.basename(p)}#styles`;
  });
  return inputs.length ? inputs.sort().join('+') : undefined;
}

function loadStats(dist: string, file: string, prefix: string, ids: Map<string, string>): EsbuildMetafile | undefined {
  const stats = tryReadJson<EsbuildMetafile>(path.join(dist, file));
  if (!stats) return undefined;
  for (const [out, meta] of Object.entries(stats.outputs)) {
    const name = logicalName(meta);
    if (name) ids.set(`${prefix}/${out}`, `${prefix}:${name}`);
  }
  return stats;
}

function staticImports(stats: EsbuildMetafile | undefined, prefix: string, start: string[]): string[] {
  const seen = new Set<string>();
  const queue = [...start];
  while (queue.length) {
    const out = queue.shift()!;
    if (seen.has(out)) continue;
    seen.add(out);
    for (const imp of stats?.outputs[out]?.imports ?? []) if (imp.kind === 'import-statement') queue.push(imp.path);
  }
  return [...seen].map((o) => `${prefix}/${o}`);
}

/** `routes` from `server/angular-app-manifest.mjs`: route → lazy chunks to preload. */
function readAppManifest(file: string): Array<{ route: string; preload: string[] }> {
  if (!exists(file)) return [];
  const program = parseJs(readText(file));
  if (!program) return [];
  const out: Array<{ route: string; preload: string[] }> = [];
  walk(program, (node) => {
    if (node.type !== 'Property' || propKey(node.key) !== 'routes') return;
    const value = literalValue(node.value as never);
    if (!Array.isArray(value)) return;
    for (const r of value as Array<Record<string, unknown>>) {
      if (r && typeof r['route'] === 'string') {
        out.push({
          route: r['route'],
          preload: Array.isArray(r['preload'])
            ? (r['preload'] as unknown[]).filter((x): x is string => typeof x === 'string')
            : [],
        });
      }
    }
  });
  return out;
}

const ROUTE_KEYS = ['loadComponent', 'loadChildren', 'component', 'children', 'redirectTo'];

/**
 * Routes of a client-rendered app, read from the router configuration inside the
 * browser bundle (`[{ path: 'login', loadComponent: () => import('./chunk-X.js') }, …]`).
 * The code is parsed, never run. Each route gets the lazy chunks on its way.
 */
function readClientRoutes(dist: string, entryFiles: string[]): Array<{ route: string; preload: string[] }> {
  const programs = new Map<string, AnyNode | undefined>();
  const program = (file: string): AnyNode | undefined => {
    if (!programs.has(file)) {
      const abs = path.join(dist, 'browser', file);
      programs.set(file, exists(abs) ? parseJs(readText(abs)) : undefined);
    }
    return programs.get(file);
  };
  const props = (node: AnyNode): Map<string, AnyNode> => {
    const out = new Map<string, AnyNode>();
    if (node.type !== 'ObjectExpression') return out;
    for (const p of node.properties) {
      if (p.type !== 'Property') continue;
      const key = propKey(p.key);
      if (key) out.set(key, p.value);
    }
    return out;
  };
  const isRouteArray = (node: AnyNode): boolean => {
    if (node.type !== 'ArrayExpression' || node.elements.length === 0) return false;
    let routeLike = false;
    for (const el of node.elements) {
      if (!el || el.type !== 'ObjectExpression') return false;
      const p = props(el);
      const at = p.get('path');
      if (!at || typeof literalValue(at) !== 'string') return false;
      if (ROUTE_KEYS.some((k) => p.has(k))) routeLike = true;
    }
    return routeLike;
  };
  /** Route arrays in a file that are not the `children` of another route. */
  const rootArrays = (file: string): AnyNode[] => {
    const root = program(file);
    const out: AnyNode[] = [];
    if (root) {
      walk(root, (node, parent) => {
        const nested = parent?.type === 'Property' && propKey(parent.key) === 'children';
        if (!nested && isRouteArray(node)) out.push(node);
      });
    }
    return out;
  };
  const lazyChunk = (node: AnyNode | undefined): string | undefined => {
    let found: string | undefined;
    if (node) {
      walk(node, (n) => {
        if (found || n.type !== 'ImportExpression') return;
        const source = literalValue(n.source);
        if (typeof source === 'string') found = path.posix.basename(source);
      });
    }
    return found;
  };

  const routes = new Map<string, Set<string>>();
  const visited = new Set<string>();
  const visit = (array: AnyNode, prefix: string, chain: string[]): void => {
    if (array.type !== 'ArrayExpression') return;
    for (const el of array.elements) {
      if (!el) continue;
      const p = props(el);
      const segment = literalValue(p.get('path')) as string;
      if (p.has('redirectTo')) continue;
      const full = [prefix, segment].filter(Boolean).join('/');
      const here = [...chain];
      const component = lazyChunk(p.get('loadComponent'));
      if (component) here.push(component);
      const children = p.get('children');
      const lazyChildren = lazyChunk(p.get('loadChildren'));
      if (children) visit(children, full, here);
      if (lazyChildren && !visited.has(`${full}\0${lazyChildren}`)) {
        visited.add(`${full}\0${lazyChildren}`);
        for (const nested of rootArrays(lazyChildren)) visit(nested, full, [...here, lazyChildren]);
      }
      if (children || p.has('loadChildren')) continue;
      if (!p.has('component') && !p.has('loadComponent')) continue;
      const route = ('/' + full).replace(/:(\w+)/g, '[$1]').replace(/\*\*$/, '[...]');
      const set = routes.get(route) ?? new Set<string>();
      for (const chunk of here) set.add(chunk);
      routes.set(route, set);
    }
  };
  for (const file of entryFiles) for (const array of rootArrays(file)) visit(array, '', []);
  return [...routes].map(([route, chunks]) => ({ route, preload: [...chunks] }));
}

function load(dir: string): BuildModel {
  const dist = resolveDist(dir)!;
  const model = emptyModel('angular', dist);
  const all = new Set(listFiles(dist));
  model.ignore.push(
    /^(?:(?:browser|server)-)?stats\.json$/,
    /^prerendered-routes\.json$/,
    /^3rdpartylicenses\.txt$/,
    /^server\/angular-app(?:-engine)?-manifest\.mjs$/,
  );
  // Server-rendered apps write `browser-stats.json` and `server-stats.json`; client-only apps write `stats.json`.
  const browserStats =
    loadStats(dist, 'browser-stats.json', 'browser', model.logicalIds) ??
    loadStats(dist, 'stats.json', 'browser', model.logicalIds);
  const serverStats = loadStats(dist, 'server-stats.json', 'server', model.logicalIds);
  if (!browserStats) {
    model.notes.push(
      'Build with `ng build --stats-json` so route-impact can name chunks by their source and stop the hash cascade from flagging every route.',
    );
  }

  // The app shell: main bundle, polyfills, global styles (everything index.csr.html loads).
  const shellHtml = ['browser/index.csr.html', 'browser/index.html'].find((f) => all.has(f));
  const shell = shellHtml ? htmlAssets(dist, shellHtml, 'browser') : [];
  const runtime = staticImports(
    browserStats,
    'browser',
    shell.filter((f) => f.endsWith('.js')).map((f) => f.slice('browser/'.length)),
  );

  const serverByEntry = new Map<string, string>();
  for (const [out, meta] of Object.entries(serverStats?.outputs ?? {}))
    if (meta.entryPoint) serverByEntry.set(meta.entryPoint, out);

  const routes = readAppManifest(path.join(dist, 'server', 'angular-app-manifest.mjs'));
  if (!routes.length) {
    const pre = tryReadJson<{ routes?: Record<string, unknown> }>(path.join(dist, 'prerendered-routes.json'));
    for (const r of Object.keys(pre?.routes ?? {})) routes.push({ route: r, preload: [] });
  }
  if (!routes.length) {
    // A client-rendered app: no server manifest, nothing prerendered.
    routes.push(
      ...readClientRoutes(
        dist,
        runtime.filter((f) => f.endsWith('.js')).map((f) => f.slice('browser/'.length)),
      ),
    );
    if (routes.length)
      model.notes.push('Routes were read from the router configuration in the browser bundle (client-rendered app).');
  }
  for (const r of routes) {
    const assets: RouteAsset[] = [];
    for (const chunk of r.preload) {
      const entry = browserStats?.outputs[chunk]?.entryPoint;
      assets.push({ file: `browser/${chunk}`, role: entry ? 'page' : 'client', segment: entry });
      pushAll(assets, staticImports(browserStats, 'browser', [chunk]).slice(1), 'client');
      // The server-side build of the same lazy component.
      const serverChunk = entry ? serverByEntry.get(entry) : undefined;
      if (serverChunk) pushAll(assets, staticImports(serverStats, 'server', [serverChunk]), 'server', entry);
    }
    pushAll(assets, runtime, 'runtime');
    pushAll(
      assets,
      shell.filter((f) => f.endsWith('.css')),
      'css',
    );
    // The app shell HTML (client- and server-rendered fallbacks) is part of every route.
    pushAll(
      assets,
      [
        'browser/index.csr.html',
        'server/assets-chunks/index.csr.html.mjs',
        'server/index.server.html',
        'server/assets-chunks/index.server.html.mjs',
      ].filter((f) => all.has(f)),
      'runtime',
    );
    // In a client-rendered app `index.html` is the shell of every route.
    if (shellHtml === 'browser/index.html') assets.push({ file: shellHtml, role: 'runtime' });
    const stem = routeToFileStem(r.route);
    for (const f of [`browser/${stem}/index.html`, `server/assets-chunks/${stem}/index.html.mjs`]) {
      if (all.has(f)) assets.push({ file: f, role: 'prerender' });
    }
    model.routes.push({ route: r.route, kind: 'page', assets });
  }
  return model;
}

export const angularAdapter: Adapter = {
  name: 'angular',
  detect: (dir) => resolveDist(dir) !== undefined,
  load,
};
