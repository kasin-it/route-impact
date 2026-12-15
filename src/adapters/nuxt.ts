import path from 'node:path';
import type { BuildModel, RouteAsset } from '../types.ts';
import { exists, listFiles, readText, tryReadJson } from '../util/fs.ts';
import { literalValue, parseJs, propKey, walk, type AnyNode } from '../util/js.ts';
import { createStaticClosure, emptyModel, pushAll, routeToFileStem } from './common.ts';
import type { Adapter } from './index.ts';

function resolveOutput(dir: string): string | undefined {
  for (const candidate of [dir, path.join(dir, '.output')]) {
    if (exists(path.join(candidate, 'nitro.json')) && exists(path.join(candidate, 'server', 'chunks')))
      return candidate;
  }
  return undefined;
}

interface ClientManifest {
  /** module key → client file (relative to public/_nuxt) */
  fileOf: Map<string, string>;
  /** shared chunk file → its chunk name (`Price`, `head`) */
  nameOf: Map<string, string>;
  /** module key → keys it preloads (its static closure, CSS included) */
  preload: Map<string, string[]>;
  entryKey?: string;
}

/** Reads Nuxt's precomputed client manifest (`server/chunks/virtual/precomputed.mjs`) without running it. */
function readClientManifest(file: string): ClientManifest {
  const out: ClientManifest = { fileOf: new Map(), nameOf: new Map(), preload: new Map() };
  if (!exists(file)) return out;
  const program = parseJs(readText(file));
  if (!program) return out;
  walk(program, (node) => {
    if (node.type !== 'ObjectExpression') return;
    const value = literalValue(node) as Record<string, unknown>;
    if (typeof value['file'] === 'string') {
      const f = value['file'];
      if (typeof value['src'] === 'string') out.fileOf.set(value['src'], f);
      else if (typeof value['name'] === 'string' && f.endsWith('.js')) out.nameOf.set(f, value['name']);
      if (value['isEntry'] === true && typeof value['src'] === 'string') out.entryKey = value['src'];
    }
    for (const p of node.properties) {
      if (p.type !== 'Property' || propKey(p.key) !== 'dependencies' || p.value.type !== 'ObjectExpression') continue;
      for (const dep of p.value.properties) {
        if (dep.type !== 'Property' || dep.value.type !== 'ObjectExpression') continue;
        const key = propKey(dep.key);
        if (!key) continue;
        for (const inner of dep.value.properties) {
          if (
            inner.type === 'Property' &&
            propKey(inner.key) === 'preload' &&
            inner.value.type === 'ObjectExpression'
          ) {
            out.preload.set(
              key,
              inner.value.properties.flatMap((x) =>
                x.type === 'Property' ? [propKey(x.key)].filter((k): k is string => !!k) : [],
              ),
            );
          }
        }
      }
    }
  });
  return out;
}

function clientFile(cm: ClientManifest, key: string): string | undefined {
  if (key.endsWith('.css')) return `public/_nuxt/${key}`;
  if (key.startsWith('_') && /\.m?js$/.test(key)) return `public/_nuxt/${key.slice(1)}`;
  const f = cm.fileOf.get(key);
  return f ? `public/_nuxt/${f}` : undefined;
}

function clientAssetsOf(cm: ClientManifest, key: string): string[] {
  const keys = cm.preload.get(key) ?? [key];
  return keys.map((k) => clientFile(cm, k)).filter((f): f is string => !!f);
}

interface NuxtRoute {
  path: string;
  serverChunk: string;
}

/** Route table and layouts from `server/chunks/virtual/entry.mjs`. */
function readRouteTable(entryRel: string, src: string): { routes: NuxtRoute[]; layouts: Map<string, string> } {
  const program = parseJs(src);
  const routes: NuxtRoute[] = [];
  const layouts = new Map<string, string>();
  if (!program) return { routes, layouts };
  const dir = path.posix.dirname(entryRel);
  const importIn = (node: AnyNode): string | undefined => {
    let found: string | undefined;
    walk(node, (n) => {
      if (!found && n.type === 'ImportExpression') {
        const v = literalValue(n.source);
        if (typeof v === 'string') found = path.posix.normalize(path.posix.join(dir, v));
      }
    });
    return found;
  };
  walk(program, (node) => {
    if (node.type === 'ObjectExpression') {
      const props = new Map<string, AnyNode>();
      for (const p of node.properties) if (p.type === 'Property') props.set(propKey(p.key) ?? '', p.value as AnyNode);
      const routePath = literalValue(props.get('path'));
      const component = props.get('component');
      if (typeof routePath === 'string' && component) {
        const chunk = importIn(component);
        if (chunk) routes.push({ path: routePath, serverChunk: chunk });
      }
    }
    if (
      node.type === 'VariableDeclarator' &&
      node.id.type === 'Identifier' &&
      node.id.name.endsWith('layouts_default') &&
      node.init?.type === 'ObjectExpression'
    ) {
      for (const p of node.init.properties) {
        if (p.type !== 'Property') continue;
        const chunk = importIn(p.value as AnyNode);
        const name = propKey(p.key);
        if (chunk && name) layouts.set(name, chunk);
      }
    }
  });
  return { routes, layouts };
}

/** The source module a Nuxt SSR chunk renders, from its `ssrContext.modules.add("pages/x.vue")` call. */
function sourceOf(root: string, rel: string): string | undefined {
  return /\.add\("([^"]+\.vue)"\)/.exec(readText(path.join(root, rel)))?.[1];
}

/** `/shop/:id()` → `/shop/[id]` */
function normalizePath(p: string): string {
  return p.replace(/:(\w+)\(\)\*?/g, '[$1]').replace(/:(\w+)\??/g, '[$1]') || '/';
}

function load(dir: string): BuildModel {
  const out = resolveOutput(dir)!;
  const model = emptyModel('nuxt', out);
  const all = new Set(listFiles(out));
  const nitro = tryReadJson<{ framework?: { version?: string } }>(path.join(out, 'nitro.json'));
  model.frameworkVersion = nitro?.framework?.version;
  const latest = tryReadJson<{ id?: string }>(path.join(out, 'public', '_nuxt', 'builds', 'latest.json'));
  if (latest?.id && latest.id.length >= 4) model.volatileTokens.push(latest.id);
  if (latest?.id && /^[0-9a-f-]{36}$/.test(latest.id)) {
    model.notes.push('Nuxt buildId is random; set `buildId` in nuxt.config (e.g. the git SHA) for cleaner diffs.');
  }
  model.ignore.push(/^nitro\.json$/, /^public\/_nuxt\/builds\//);
  model.volatilePatterns.push(
    { pattern: /("?prerenderedAt"?\s*:\s*)\d{10,}/g, replacement: '$1⟨time⟩' },
    { pattern: /("?mtime"?\s*:\s*)"[^"]*"/g, replacement: '$1"⟨time⟩"' },
    { pattern: /("?timestamp"?\s*:\s*)\d{10,}/g, replacement: '$1⟨time⟩' },
    // Nitro's public-asset table: etags hash the raw files (prerender timestamps included).
    { pattern: /("?etag"?\s*:\s*)"\\"[^"\\]*\\""/g, replacement: '$1"⟨etag⟩"', files: /^server\// },
    // Nitro's table of public files (sizes, paths) is sorted by hashed name; the files themselves are compared directly.
    {
      pattern: /^const assets = \{[\s\S]*?^\};/m,
      replacement: 'const assets = ⟨public asset table⟩;',
      files: /^server\/chunks\/nitro\//,
    },
    // Payloads are serialized with devalue, so `prerenderedAt` is a bare epoch-ms number.
    { pattern: /\b1[6-9]\d{11}\b/g, replacement: '⟨time⟩', files: /(?:_payload\.json|\.html)$/ },
  );

  const cm = readClientManifest(path.join(out, 'server', 'chunks', 'virtual', 'precomputed.mjs'));
  for (const [src, file] of cm.fileOf) model.logicalIds.set(`public/_nuxt/${file}`, src);
  const nameCount = new Map<string, number>();
  for (const n of cm.nameOf.values()) nameCount.set(n, (nameCount.get(n) ?? 0) + 1);
  for (const [file, name] of cm.nameOf)
    if (nameCount.get(name) === 1) model.logicalIds.set(`public/_nuxt/${file}`, `chunk:${name}`);
  const runtime = cm.entryKey ? clientAssetsOf(cm, cm.entryKey) : [];

  const entryRel = 'server/chunks/virtual/entry.mjs';
  if (!all.has(entryRel)) {
    model.notes.push('No Nuxt route table found (server/chunks/virtual/entry.mjs); is the pages/ directory used?');
    return model;
  }
  const { routes, layouts } = readRouteTable(entryRel, readText(path.join(out, entryRel)));
  const serverClosure = createStaticClosure(out);
  const defaultLayout = layouts.get('default');
  // Server-side CSS per component: `"pages/x.vue": () => import('../build/x-styles.<hash>.mjs')`.
  const ssrStyles = new Map<string, string>();
  const stylesRel = 'server/chunks/virtual/styles.mjs';
  if (all.has(stylesRel)) {
    for (const m of readText(path.join(out, stylesRel)).matchAll(
      /"([^"]+\.vue)"\s*:\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]/g,
    )) {
      ssrStyles.set(m[1]!, path.posix.normalize(path.posix.join('server/chunks/virtual', m[2]!)));
    }
  }
  const stylesFor = (src: string | undefined) => (src && ssrStyles.has(src) ? [ssrStyles.get(src)!] : []);
  const layoutAssets: RouteAsset[] = [];
  if (defaultLayout) {
    const layoutSrc = sourceOf(out, defaultLayout) ?? 'layouts/default.vue';
    layoutAssets.push({ file: defaultLayout, role: 'layout', segment: layoutSrc });
    pushAll(layoutAssets, serverClosure([defaultLayout]), 'server', layoutSrc);
    pushAll(layoutAssets, clientAssetsOf(cm, layoutSrc), 'layout', layoutSrc);
    pushAll(layoutAssets, stylesFor(layoutSrc), 'layout', layoutSrc);
  }
  for (const r of routes) {
    const route = normalizePath(r.path);
    const assets: RouteAsset[] = [];
    const pageSrc = sourceOf(out, r.serverChunk);
    pushAll(assets, serverClosure([r.serverChunk]), 'server', pageSrc);
    assets.push({ file: r.serverChunk, role: 'page', segment: pageSrc });
    pushAll(assets, stylesFor(pageSrc), 'page', pageSrc);
    if (pageSrc) {
      const client = clientAssetsOf(cm, pageSrc);
      const own = cm.fileOf.get(pageSrc);
      for (const f of client)
        assets.push({
          file: f,
          role: own && f.endsWith(own) ? 'page' : f.endsWith('.css') ? 'css' : 'client',
          segment: pageSrc,
        });
    }
    assets.push(...layoutAssets);
    pushAll(assets, runtime, 'runtime');
    const stem = routeToFileStem(route);
    for (const f of [
      `public/${stem}/index.html`,
      `public/${stem}.html`,
      `public/${stem}/_payload.json`,
      stem === 'index' ? 'public/index.html' : '',
      stem === 'index' ? 'public/_payload.json' : '',
    ]) {
      if (f && all.has(f)) assets.push({ file: f, role: 'prerender' });
    }
    model.routes.push({ route, kind: 'page', assets });
  }
  return model;
}

export const nuxtAdapter: Adapter = {
  name: 'nuxt',
  detect: (dir) => resolveOutput(dir) !== undefined,
  load,
};
