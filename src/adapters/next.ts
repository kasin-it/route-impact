import fs from 'node:fs';
import path from 'node:path';
import type { BuildModel, RouteAsset, RouteInfo } from '../types.ts';
import { exists, joinRel, listFiles, readText, tryReadJson } from '../util/fs.ts';
import { htmlAssetRefs } from '../util/html.ts';
import { collectConsts, keyedAssignments, literalValue, parseJs, propKey, walk, type AnyNode } from '../util/js.ts';
import { stripHash } from '../util/names.ts';
import { emptyModel, pushAll, routeToFileStem } from './common.ts';
import type { Adapter } from './index.ts';

interface BuildManifest {
  pages?: Record<string, string[]>;
  polyfillFiles?: string[];
  rootMainFiles?: string[];
}

interface ClientReferenceManifest {
  entryJSFiles?: Record<string, string[]>;
  entryCSSFiles?: Record<string, Array<{ path: string; inlined?: boolean } | string>>;
  clientModules?: Record<string, { chunks?: string[] } | unknown>;
}

/** Files under `.next` that are per-build noise or describe every route at once. */
const NEXT_IGNORE = [
  /^cache\//,
  /^trace/,
  /^types\//,
  /^diagnostics\//,
  /^BUILD_ID$/,
  /^(?:prerender|routes|images|export-marker|required-server-files|app-path-routes|react-loadable|dynamic-css)-?manifest\.json$/,
  /^required-server-files\.(?:js|json)$/,
  /^server\/(?:preview-props|prefetch-hints|functions-config-manifest|next-font-manifest|middleware-manifest|pages-manifest|app-paths-manifest|server-reference-manifest)\.(?:json|js)$/,
  /^server\/(?:interception-route-rewrite-manifest|middleware-build-manifest|next-font-manifest|server-reference-manifest)\.js$/,
  /\.nft\.json$/,
  /^(?:next-server|next-minimal-server)\.js\.nft\.json$/,
  /^package\.json$/,
];

function resolveDistDir(dir: string): string | undefined {
  for (const candidate of [dir, path.join(dir, '.next')]) {
    if (exists(path.join(candidate, 'BUILD_ID')) && exists(path.join(candidate, 'build-manifest.json')))
      return candidate;
  }
  return undefined;
}

function readClientReferenceManifest(
  file: string,
  chunkModules?: Map<string, Set<string>>,
): ClientReferenceManifest | undefined {
  if (!exists(file)) return undefined;
  const program = parseJs(readText(file));
  if (!program) return undefined;
  const env = collectConsts(program);
  if (chunkModules) collectChunkModules(program, env, chunkModules);
  for (const { value } of keyedAssignments(program, env)) {
    if (
      value &&
      typeof value === 'object' &&
      ('entryJSFiles' in value || 'entryCSSFiles' in value || 'clientModules' in value)
    ) {
      return value as ClientReferenceManifest;
    }
  }
  return undefined;
}

/**
 * `clientModules` maps each client component to the chunks that hold it:
 * `"[project]/components/Price.js": e(74367, ["static/chunks/x.js"])` (Turbopack)
 * or `{ id, chunks: ["123", "static/chunks/x.js"] }` (webpack). Records chunk → modules.
 */
function collectChunkModules(program: AnyNode, env: Map<string, unknown>, into: Map<string, Set<string>>): void {
  walk(program, (node) => {
    if (node.type !== 'Property' || propKey(node.key) !== 'clientModules' || node.value.type !== 'ObjectExpression')
      return;
    for (const prop of node.value.properties) {
      if (prop.type !== 'Property') continue;
      const mod = propKey(prop.key);
      if (!mod) continue;
      let chunks: unknown;
      if (prop.value.type === 'CallExpression') chunks = literalValue(prop.value.arguments[1] as AnyNode, env);
      else {
        const v = literalValue(prop.value as AnyNode, env) as { chunks?: unknown } | undefined;
        chunks = v && typeof v === 'object' ? v.chunks : undefined;
      }
      if (!Array.isArray(chunks)) continue;
      for (const c of chunks) {
        if (typeof c !== 'string' || !c.includes('/')) continue;
        const rel = c.replace(/^\/?_next\//, '');
        const set = into.get(rel) ?? new Set<string>();
        set.add(mod);
        into.set(rel, set);
      }
    }
  });
}

/** A readable name for a client chunk from the modules it holds: `components/Price.js`, `vendor:react-dom`. */
function chunkLabel(mods: Set<string>, appDir?: string): string | undefined {
  const clean = [...mods]
    .map((m) => segmentName(m, appDir) + (/\.[mc]?[jt]sx?$/.exec(m)?.[0] ?? ''))
    .filter((m) => !m.includes('/esm/'));
  const own = clean.filter((m) => !m.includes('node_modules/')).sort();
  if (own.length) return own.length > 3 ? `${own.slice(0, 3).join('+')}+${own.length - 3} more` : own.join('+');
  const pkgs = [...new Set(clean.map((m) => /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(m)?.[1]).filter(Boolean))].sort();
  return pkgs.length ? `vendor:${pkgs.slice(0, 3).join('+')}` : undefined;
}

/** `[project]/app/shop/layout` or `/abs/app/shop/layout` → `app/shop/layout`. */
function segmentName(key: string, appDir?: string): string {
  let k = key.replace(/^\[project\]\//, '');
  if (appDir && k.startsWith(appDir)) k = k.slice(appDir.length).replace(/^\/+/, '');
  return k.replace(/\.(?:[mc]?[jt]sx?)$/, '');
}

function nftFiles(distDir: string, nftRel: string): string[] {
  const nft = tryReadJson<{ files?: string[] }>(path.join(distDir, nftRel));
  if (!nft?.files) return [];
  const dir = path.posix.dirname(nftRel);
  const out: string[] = [];
  for (const f of nft.files) {
    const rel = joinRel(dir, f);
    // Keep the route's compiled server code; leave out node_modules (outside .next) and global manifests.
    if (rel && (rel.startsWith('server/chunks/') || rel.startsWith('server/app/') || rel.startsWith('server/pages/')))
      out.push(rel);
  }
  return out;
}

function prerenderFiles(distDir: string, all: Set<string>, base: string, stem: string): string[] {
  const prefix = `${base}/${stem}`;
  const out: string[] = [];
  for (const ext of ['.html', '.rsc', '.meta', '.body', '.json', '.prefetch.rsc'])
    if (all.has(prefix + ext)) out.push(prefix + ext);
  const segDir = `${prefix}.segments/`;
  for (const f of all) if (f.startsWith(segDir)) out.push(f);
  return out;
}

/** Client chunks a prerendered page/RSC payload references (`/_next/static/...`). */
function referencedStatic(distDir: string, files: string[], all: Set<string>): string[] {
  const out = new Set<string>();
  for (const f of files) {
    if (!/\.(html|rsc)$/.test(f)) continue;
    const text = readText(path.join(distDir, f));
    const refs = f.endsWith('.html')
      ? htmlAssetRefs(text)
      : [...text.matchAll(/\/_next\/(static\/[\w@\-./[\]]+\.(?:js|css))/g)].map((m) => `/_next/${m[1]}`);
    for (const ref of refs) {
      const m = /\/_next\/(static\/[^?#"']+)/.exec(ref);
      if (m && all.has(decodeURIComponent(m[1]!))) out.add(decodeURIComponent(m[1]!));
    }
  }
  return [...out];
}

function load(dir: string): BuildModel {
  const distDir = resolveDistDir(dir)!;
  const model = emptyModel('next', distDir);
  const all = new Set(listFiles(distDir));
  const buildId = readText(path.join(distDir, 'BUILD_ID')).trim();
  model.volatileTokens.push(buildId);
  const framework = tryReadJson<{ version?: string }>(path.join(distDir, 'diagnostics', 'framework.json'));
  model.frameworkVersion = framework?.version;
  const rsf = tryReadJson<{ appDir?: string; config?: { outputFileTracingRoot?: string } }>(
    path.join(distDir, 'required-server-files.json'),
  );
  const appDir = rsf?.appDir?.replace(/\/+$/, '');
  if (appDir) model.volatileTokens.push(appDir);
  model.projectDir = appDir;
  model.bundler =
    all.has('diagnostics/route-bundle-stats.json') || [...all].some((f) => f.startsWith('static/chunks/turbopack-'))
      ? 'turbopack'
      : 'webpack';
  if (rsf?.config?.outputFileTracingRoot)
    model.volatileTokens.push(rsf.config.outputFileTracingRoot.replace(/\/+$/, ''));
  model.ignore.push(...NEXT_IGNORE);
  // Random per-build secrets embedded in server output.
  model.volatilePatterns.push(
    {
      pattern: /"(previewModeId|previewModeSigningKey|previewModeEncryptionKey|encryptionKey)":\s*"[^"]*"/g,
      replacement: '"$1":"⟨secret⟩"',
    },
    {
      pattern: /process\.env\.__NEXT_PREVIEW_MODE_ID\s*=\s*"[^"]*"/g,
      replacement: 'process.env.__NEXT_PREVIEW_MODE_ID="⟨secret⟩"',
    },
  );

  const buildManifest = tryReadJson<BuildManifest>(path.join(distDir, 'build-manifest.json')) ?? {};
  const runtime = [...(buildManifest.rootMainFiles ?? []), ...(buildManifest.polyfillFiles ?? [])].filter((f) =>
    all.has(f),
  );
  const bundleStats = new Map<string, string[]>();
  for (const entry of tryReadJson<Array<{ route: string; firstLoadChunkPaths?: string[] }>>(
    path.join(distDir, 'diagnostics', 'route-bundle-stats.json'),
  ) ?? []) {
    bundleStats.set(
      entry.route,
      (entry.firstLoadChunkPaths ?? []).map((p) => p.replace(/^\.next\//, '')).filter((p) => all.has(p)),
    );
  }

  const chunkModules = new Map<string, Set<string>>();
  // --- App Router ---
  const appRoutes = tryReadJson<Record<string, string>>(path.join(distDir, 'app-path-routes-manifest.json')) ?? {};
  for (const [entry, route] of Object.entries(appRoutes)) {
    const isPage = entry.endsWith('/page');
    const kind: RouteInfo['kind'] = isPage ? 'page' : entry.endsWith('/route') ? 'api' : 'other';
    const assets: RouteAsset[] = [];
    const serverEntry = `server/app${entry}.js`;
    if (all.has(serverEntry)) assets.push({ file: serverEntry, role: 'server' });
    pushAll(assets, nftFiles(distDir, `${serverEntry}.nft.json`), 'server');

    const crmRel = `server/app${entry}_client-reference-manifest.js`;
    const crm = readClientReferenceManifest(path.join(distDir, crmRel), chunkModules);
    const pageSegment = `app${entry}`;
    const roleFor = (seg: string) => (seg === pageSegment ? 'page' : seg.endsWith('/layout') ? 'layout' : 'client');
    if (crm?.entryJSFiles) {
      for (const [key, files] of Object.entries(crm.entryJSFiles)) {
        const seg = segmentName(key, appDir);
        pushAll(
          assets,
          files.filter((f) => all.has(f)),
          roleFor(seg),
          seg,
        );
      }
    }
    if (crm?.entryCSSFiles) {
      for (const [key, files] of Object.entries(crm.entryCSSFiles)) {
        const seg = segmentName(key, appDir);
        const paths = files.map((f) => (typeof f === 'string' ? f : f.path)).filter((f) => all.has(f));
        pushAll(assets, paths, roleFor(seg) === 'client' ? 'css' : roleFor(seg), seg);
      }
    }
    if (!crm?.entryJSFiles && isPage) {
      // webpack: per-segment chunks follow `static/chunks/app/<segment>/(page|layout)-<hash>.js`.
      const parts = entry.split('/').filter(Boolean).slice(0, -1);
      for (let i = 0; i <= parts.length; i++) {
        const segDir = ['static/chunks/app', ...parts.slice(0, i)].join('/');
        for (const f of all) {
          if (path.posix.dirname(f) !== segDir) continue;
          const base = path.posix.basename(f);
          if (base.startsWith('layout-'))
            assets.push({
              file: f,
              role: 'layout',
              segment: `app/${parts.slice(0, i).join('/')}${i ? '/' : ''}layout`,
            });
          if (i === parts.length && base.startsWith('page-'))
            assets.push({ file: f, role: 'page', segment: pageSegment });
        }
      }
    }
    pushAll(assets, runtime, 'runtime');
    pushAll(assets, bundleStats.get(route) ?? [], 'client');

    const prerendered = prerenderFiles(distDir, all, 'server/app', routeToFileStem(route));
    pushAll(assets, prerendered, 'prerender');
    pushAll(
      assets,
      referencedStatic(distDir, prerendered, all).filter((f) => !assets.some((a) => a.file === f)),
      'client',
    );
    if (all.has(crmRel)) assets.push({ file: crmRel, role: 'server' });
    model.routes.push({ route, kind, assets });
  }

  // Name content-hashed client chunks after the client components they contain.
  const labels = new Map<string, string>();
  const labelCount = new Map<string, number>();
  for (const [chunk, mods] of chunkModules) {
    // Only for chunks whose file name is nothing but a hash; `page-<hash>.js` already says what it is.
    if (!all.has(chunk) || stripHash(path.posix.basename(chunk)) !== '[hash].js') continue;
    const label = chunkLabel(mods, appDir);
    if (!label) continue;
    labels.set(chunk, label);
    labelCount.set(label, (labelCount.get(label) ?? 0) + 1);
  }
  for (const [chunk, label] of labels) if (labelCount.get(label) === 1) model.logicalIds.set(chunk, `client:${label}`);

  // --- Pages Router ---
  const pagesManifest = tryReadJson<Record<string, string>>(path.join(distDir, 'server', 'pages-manifest.json')) ?? {};
  for (const [route, file] of Object.entries(pagesManifest)) {
    if (/^\/(?:_app|_document|_error)$/.test(route) || appRoutes[`${route}/page`]) continue;
    const assets: RouteAsset[] = [];
    const serverFile = `server/${file}`;
    if (all.has(serverFile)) assets.push({ file: serverFile, role: file.endsWith('.html') ? 'prerender' : 'server' });
    pushAll(assets, nftFiles(distDir, `${serverFile}.nft.json`), 'server');
    pushAll(
      assets,
      (buildManifest.pages?.[route] ?? []).filter((f) => all.has(f)),
      'page',
      `pages${route}`,
    );
    pushAll(
      assets,
      (buildManifest.pages?.['/_app'] ?? []).filter((f) => all.has(f)),
      'layout',
      'pages/_app',
    );
    pushAll(
      assets,
      (buildManifest.polyfillFiles ?? []).filter((f) => all.has(f)),
      'runtime',
    );
    for (const f of all) {
      if (f.startsWith(`static/chunks/pages${route === '/' ? '/index' : route}-`) && f.endsWith('.js'))
        assets.push({ file: f, role: 'page', segment: `pages${route}` });
    }
    const json = `server/pages/${routeToFileStem(route)}.json`;
    if (all.has(json)) assets.push({ file: json, role: 'prerender' });
    model.routes.push({ route, kind: route.startsWith('/api/') ? 'api' : 'page', assets });
  }

  // Prerendered pages of dynamic routes (`/blog/hello` for `/blog/[slug]`) belong to their route.
  const prerenderManifest = tryReadJson<{ routes?: Record<string, { srcRoute?: string | null }> }>(
    path.join(distDir, 'prerender-manifest.json'),
  );
  const byRoute = new Map(model.routes.map((r) => [r.route, r]));
  const segmentFiles = new Map<string, string[]>();
  for (const f of all) {
    const m = /^(server\/app\/.+)\.segments\//.exec(f);
    if (m) segmentFiles.set(m[1]!, [...(segmentFiles.get(m[1]!) ?? []), f]);
  }
  for (const [page, info] of Object.entries(prerenderManifest?.routes ?? {})) {
    const owner = info.srcRoute && info.srcRoute !== page ? byRoute.get(info.srcRoute) : undefined;
    if (!owner) continue;
    const stem = routeToFileStem(page);
    const files = [
      ...['.html', '.rsc', '.meta', '.body', '.prefetch.rsc'].map((ext) => `server/app/${stem}${ext}`),
      ...(segmentFiles.get(`server/app/${stem}`) ?? []),
      ...['.html', '.json'].map((ext) => `server/pages/${stem}${ext}`),
    ];
    for (const file of files) if (all.has(file)) owner.assets.push({ file, role: 'prerender', page });
  }

  // Next.js Turbopack can compute per-route hashes itself (opt-in, undocumented).
  const rhm = tryReadJson<{ routes?: Record<string, { outputsHash?: string }> }>(
    path.join(distDir, 'diagnostics', 'routes-hashes-manifest.json'),
  );
  if (rhm?.routes) {
    model.frameworkRouteHashes = Object.fromEntries(
      Object.entries(rhm.routes).map(([r, h]) => [r, h.outputsHash ?? '']),
    );
  } else if (bundleStats.size) {
    model.notes.push(
      "Tip: build with NEXT_TURBOPACK_WRITE_ROUTES_HASHES_MANIFEST=1 so route-impact can cross-check against Next.js's own per-route hashes.",
    );
  }
  if (!fs.existsSync(path.join(distDir, 'app-path-routes-manifest.json')) && !Object.keys(pagesManifest).length) {
    model.notes.push('No Next.js route manifests found; is this a complete `.next` directory?');
  }
  return model;
}

export const nextAdapter: Adapter = {
  name: 'next',
  detect: (dir) => resolveDistDir(dir) !== undefined,
  load,
};
