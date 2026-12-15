import path from 'node:path';
import type { BuildModel, RouteAsset } from '../types.ts';
import { exists, listFiles, readText, tryReadJson } from '../util/fs.ts';
import { exportedConsts, literalValue, parseJs, walk, type AnyNode } from '../util/js.ts';
import {
  emptyModel,
  pushAll,
  routeToFileStem,
  createStaticClosure,
  viteManifestIds,
  type ViteManifestChunk,
} from './common.ts';
import type { Adapter } from './index.ts';

function resolveOutputDir(dir: string): string | undefined {
  for (const candidate of [dir, path.join(dir, 'output'), path.join(dir, '.svelte-kit', 'output')]) {
    if (exists(path.join(candidate, 'server', 'manifest-full.js')) && exists(path.join(candidate, 'client')))
      return candidate;
  }
  return undefined;
}

interface KitRoute {
  id: string;
  layouts: number[];
  leaf?: number;
  endpointFiles: string[];
}

/** Reads `routes` from `server/manifest-full.js` without running it. */
function readRoutes(src: string): KitRoute[] {
  const program = parseJs(src);
  if (!program) return [];
  const routes: KitRoute[] = [];
  walk(program, (node) => {
    if (node.type !== 'ObjectExpression') return;
    const props = new Map<string, AnyNode>();
    for (const p of node.properties) {
      if (p.type === 'Property' && p.key.type === 'Identifier') props.set(p.key.name, p.value as AnyNode);
    }
    const id = literalValue(props.get('id'));
    if (typeof id !== 'string' || !props.has('pattern') || !props.has('page')) return;
    const page = literalValue(props.get('page')) as { layouts?: unknown[]; leaf?: unknown } | null;
    const endpointFiles: string[] = [];
    const endpoint = props.get('endpoint');
    if (endpoint) {
      walk(endpoint, (n) => {
        if (n.type === 'ImportExpression') {
          const v = literalValue(n.source);
          if (typeof v === 'string') endpointFiles.push(v);
        }
      });
    }
    routes.push({
      id,
      layouts: (page?.layouts ?? []).filter((n): n is number => typeof n === 'number'),
      leaf: typeof page?.leaf === 'number' ? page.leaf : undefined,
      endpointFiles,
    });
  });
  return routes;
}

interface KitNode {
  file: string;
  imports: string[];
  stylesheets: string[];
  serverFiles: string[];
  name: string;
}

function readNode(
  outDir: string,
  index: number,
  staticClosure: ReturnType<typeof createStaticClosure>,
): KitNode | undefined {
  const file = `server/nodes/${index}.js`;
  const abs = path.join(outDir, file);
  if (!exists(abs)) return undefined;
  const src = readText(abs);
  const program = parseJs(src);
  const consts = program ? exportedConsts(program) : {};
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  // The node's component is loaded with a dynamic import that belongs to this node only.
  const componentImports = [...src.matchAll(/import\(\s*['"](\.\.\/entries\/[^'"]+)['"]\s*\)/g)].map((m) =>
    path.posix.join('server/nodes', m[1]!),
  );
  const serverFiles = staticClosure([file, ...componentImports], {
    stopAt: (rel) => rel === 'server/index.js' || rel === 'server/chunks/internal.js',
  });
  const component = componentImports[0] ?? file;
  const name = component
    .replace(/^server\/entries\//, '')
    .replace(/\.svelte\.js$|\.js$/, '')
    .replace(/_/g, '+');
  const imports = strings(consts['imports']).map((f) => `client/${f}`);
  return {
    file,
    imports,
    stylesheets: strings(consts['stylesheets']).map((f) => `client/${f}`),
    serverFiles,
    name,
  };
}

function load(dir: string): BuildModel {
  const outDir = resolveOutputDir(dir)!;
  const model = emptyModel('sveltekit', outDir);
  const all = new Set(listFiles(outDir));
  const version = tryReadJson<{ version?: string }>(path.join(outDir, 'client', '_app', 'version.json'))?.version;
  if (version && version.length >= 4) model.volatileTokens.push(version);
  if (version && /^\d{13}$/.test(version)) {
    model.notes.push(
      'SvelteKit uses a timestamp for the app version. Use the same version.name for both comparison builds to reduce noise.',
    );
  }
  // The app's global is named after a hash of the version: `__sveltekit_1a2b3c` in client
  // chunks and `version_hash: "1a2b3c"` on the server. It changes with every timestamp version.
  model.volatilePatterns.push(
    { pattern: /\b__sveltekit_[a-z0-9]+\b/g, replacement: '__sveltekit_⟨version⟩' },
    { pattern: /(\bversion_hash\s*:\s*)"[a-z0-9]+"/g, replacement: '$1"⟨version⟩"' },
  );
  // server/_app/** are server-side copies of the client CSS, compared through the client files.
  model.ignore.push(/^client\/_app\/version\.json$/, /^client\/\.vite\//, /^server\/\.vite\//, /^server\/_app\//);

  const clientManifest = tryReadJson<Record<string, ViteManifestChunk>>(
    path.join(outDir, 'client', '.vite', 'manifest.json'),
  );
  if (clientManifest) viteManifestIds(clientManifest, 'client', model.logicalIds);

  const manifestSrc = readText(path.join(outDir, 'server', 'manifest-full.js'));
  const runtime = [...manifestSrc.matchAll(/"(_app\/immutable\/(?:entry|chunks)\/[^"]+\.js)"/g)]
    .map((m) => `client/${m[1]}`)
    .filter((f, i, arr) => arr.indexOf(f) === i && all.has(f));
  const staticClosure = createStaticClosure(outDir);
  const nodes = new Map<number, KitNode | undefined>();
  const node = (i: number) => {
    if (!nodes.has(i)) nodes.set(i, readNode(outDir, i, staticClosure));
    return nodes.get(i);
  };

  for (const r of readRoutes(manifestSrc)) {
    const assets: RouteAsset[] = [];
    const useNode = (i: number, role: 'layout' | 'page') => {
      const n = node(i);
      if (!n) return;
      pushAll(assets, n.imports.slice(0, 1), role, n.name);
      pushAll(assets, n.imports.slice(1), 'client', n.name);
      pushAll(assets, n.stylesheets, role === 'page' ? 'page' : 'layout', n.name);
      pushAll(assets, n.serverFiles, 'server', n.name);
    };
    r.layouts.forEach((i) => useNode(i, 'layout'));
    if (r.leaf !== undefined) useNode(r.leaf, 'page');
    if (r.leaf !== undefined) pushAll(assets, runtime, 'runtime');
    const endpointServer = staticClosure(
      r.endpointFiles.map((f) => path.posix.join('server', f)),
      { stopAt: (rel) => rel === 'server/index.js' },
    );
    pushAll(assets, endpointServer, 'page', `endpoint ${r.id}`);
    const stem = routeToFileStem(r.id);
    for (const f of [
      `prerendered/pages/${stem}.html`,
      `prerendered/pages/${stem}/index.html`,
      `prerendered/pages/${stem}/__data.json`,
      `prerendered/dependencies/${stem}/__data.json`,
    ]) {
      if (all.has(f)) assets.push({ file: f, role: 'prerender' });
    }
    model.routes.push({ route: r.id, kind: r.leaf === undefined ? 'api' : 'page', assets });
  }
  // Name each node's client entry after its route file: `src/routes/checkout/+page.svelte`.
  for (const n of nodes.values()) {
    if (n?.imports[0] && n.name.startsWith('pages/'))
      model.logicalIds.set(
        n.imports[0],
        `src/routes/${n.name.slice('pages/'.length)}.svelte`.replace('/+', '/+').replace('routes//', 'routes/'),
      );
  }
  return model;
}

export const sveltekitAdapter: Adapter = {
  name: 'sveltekit',
  detect: (dir) => resolveOutputDir(dir) !== undefined,
  load,
};
