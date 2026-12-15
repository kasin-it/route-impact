import fs from 'node:fs';
import path from 'node:path';
import type { BuildModel, RouteAsset } from '../types.ts';
import { exists, listFiles, readText } from '../util/fs.ts';
import { memberAssignments, parseJs } from '../util/js.ts';
import { stripHash } from '../util/names.ts';
import { emptyModel, pushAll, routeToFileStem } from './common.ts';
import type { Adapter } from './index.ts';

interface RRRoute {
  id: string;
  parentId?: string;
  path?: string;
  index?: boolean;
  module: string;
  imports?: string[];
  css?: string[];
}

interface RRManifest {
  entry: { module: string; imports?: string[]; css?: string[] };
  routes: Record<string, RRRoute>;
  version?: string;
}

function resolveBuildDir(dir: string): string | undefined {
  for (const candidate of [dir, path.join(dir, 'build')]) {
    const assets = path.join(candidate, 'client', 'assets');
    if (exists(assets) && fs.readdirSync(assets).some((f) => /^manifest-[\w-]+\.js$/.test(f))) return candidate;
  }
  return undefined;
}

function readManifest(file: string): RRManifest | undefined {
  const program = parseJs(readText(file));
  if (!program) return undefined;
  const found = memberAssignments(program, '__reactRouterManifest')[0]?.value;
  return found && typeof found === 'object' ? (found as RRManifest) : undefined;
}

/** `/assets/x.js` → `client/assets/x.js` */
const clientRel = (url: string) => `client/${url.replace(/^\/+/, '')}`;

function chain(routes: Record<string, RRRoute>, id: string): RRRoute[] {
  const out: RRRoute[] = [];
  for (let cur: RRRoute | undefined = routes[id]; cur; cur = cur.parentId ? routes[cur.parentId] : undefined)
    out.unshift(cur);
  return out;
}

function urlOf(routes: RRRoute[]): string {
  const parts = routes.map((r) => r.path ?? '').filter(Boolean);
  const joined = parts
    .join('/')
    .replace(/\/+/g, '/')
    .replace(/^\/|\/$/g, '');
  // `:param` → `[param]`, `*` splat → `[...]` to match other frameworks' notation.
  return ('/' + joined).replace(/:(\w+)\??/g, '[$1]').replace(/\*$/, '[...]');
}

function load(dir: string): BuildModel {
  const buildDir = resolveBuildDir(dir)!;
  const model = emptyModel('react-router', buildDir);
  const all = listFiles(buildDir);
  const manifestFile = all.find((f) => /^client\/assets\/manifest-[\w-]+\.js$/.test(f))!;
  const manifest = readManifest(path.join(buildDir, manifestFile));
  if (!manifest) {
    model.notes.push(`could not read ${manifestFile}`);
    return model;
  }
  if (manifest.version) model.volatileTokens.push(manifest.version);
  // The manifest version is a hash of every route's file names; it would mark every prerendered page changed.
  model.volatilePatterns.push({ pattern: /("version"\s*:\s*")[0-9a-f]{8}(")/g, replacement: '$1⟨version⟩$2' });
  for (const r of Object.values(manifest.routes)) {
    // Route module chunks are named after the route file; use the route id as the logical id.
    model.logicalIds.set(clientRel(r.module), `route:${r.id}`);
  }

  const runtime = [manifest.entry.module, ...(manifest.entry.imports ?? []), ...(manifest.entry.css ?? [])].map(
    clientRel,
  );
  const serverFiles = all.filter((f) => f.startsWith('server/') && /\.m?js$/.test(f));
  const byUrl = new Map<string, RouteAsset[]>();
  const routeIdsByUrl = new Map<string, Set<string>>();

  for (const r of Object.values(manifest.routes)) {
    // Index routes and routes with a path render a URL; the root and pathless layouts don't.
    if (!r.index && (r.path === undefined || r.path === '')) continue;
    const routes = chain(manifest.routes, r.id);
    const url = urlOf(routes);
    const assets = byUrl.get(url) ?? [];
    for (const node of routes) {
      const self = node.id === r.id;
      const role = self ? 'page' : 'layout';
      assets.push({ file: clientRel(node.module), role, segment: node.id });
      pushAll(assets, (node.imports ?? []).map(clientRel), 'client', node.id);
      pushAll(assets, (node.css ?? []).map(clientRel), role, node.id);
      const ids = routeIdsByUrl.get(url) ?? new Set<string>();
      ids.add(node.id);
      routeIdsByUrl.set(url, ids);
    }
    pushAll(assets, runtime, 'runtime');
    assets.push({ file: manifestFile, role: 'runtime' });
    pushAll(assets, serverFiles, 'server');
    const stem = routeToFileStem(url);
    for (const f of [
      `client/${stem}/index.html`,
      `client/${stem}.html`,
      `client/${stem}.data`,
      `client/${stem === 'index' ? '_root' : stem}.data`,
    ]) {
      if (all.includes(f)) assets.push({ file: f, role: 'prerender' });
    }
    byUrl.set(url, assets);
  }
  for (const [route, assets] of byUrl) model.routes.push({ route, kind: 'page', assets });

  // The server build is one bundle for every route. Attribute changes inside it through its
  // per-module markers: route modules map to their routes; shared modules map through the
  // client chunk of the same name.
  const sourceRoutes: Record<string, string[]> = {};
  const add = (key: string, url: string) => {
    const list = (sourceRoutes[key] ??= []);
    if (!list.includes(url)) list.push(url);
  };
  for (const [url, ids] of routeIdsByUrl) for (const id of ids) add(`app/${id}`, url);
  for (const [url, assets] of byUrl) {
    for (const a of assets) {
      if (a.role !== 'client') continue;
      const stem = stripHash(path.posix.basename(a.file)).replace(/-\[hash\]\.m?js$/, '');
      add(`stem:${stem}`, url);
    }
  }
  model.opaque = serverFiles.map((file) => ({ file, sourceRoutes }));
  return model;
}

export const reactRouterAdapter: Adapter = {
  name: 'react-router',
  detect: (dir) => resolveBuildDir(dir) !== undefined,
  load,
};
