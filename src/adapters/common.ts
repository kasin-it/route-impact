import fs from 'node:fs';
import path from 'node:path';
import type { AssetRole, BuildModel, RouteAsset } from '../types.ts';
import { exists, joinRel, listFiles, readText } from '../util/fs.ts';
import { htmlAssetRefs } from '../util/html.ts';
import { importSpecifiers } from '../util/js.ts';
import { hasHash } from '../util/names.ts';

export function emptyModel(framework: string, root: string): BuildModel {
  return {
    framework,
    root: path.resolve(root),
    routes: [],
    logicalIds: new Map(),
    volatileTokens: [],
    volatilePatterns: [],
    ignore: [],
    opaque: [],
    notes: [],
  };
}

/**
 * Follows static imports (`import … from "./x.js"`) from `start` and returns
 * every reachable file inside the build. Dynamic `import()` is not followed:
 * lazy imports usually point at other routes.
 */
export function staticClosure(
  root: string,
  start: string[],
  options: { stopAt?: (rel: string) => boolean } = {},
): string[] {
  const seen = new Set<string>();
  const queue = [...start];
  while (queue.length) {
    const rel = queue.shift()!;
    if (seen.has(rel)) continue;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    seen.add(rel);
    if (options.stopAt?.(rel) || !/\.(m?js|cjs)$/.test(rel)) continue;
    const { static: specs } = importSpecifiers(readText(abs));
    for (const spec of specs) {
      if (!spec.startsWith('.') && !spec.startsWith('/')) continue;
      const next = spec.startsWith('/') ? spec.slice(1) : joinRel(path.posix.dirname(rel), spec);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return [...seen];
}

/**
 * Resolves the asset URLs an HTML file references to build-relative paths,
 * given the directory that is served at `/` (e.g. `dist`, `client`, `public`).
 */
export function htmlAssets(root: string, htmlRel: string, publicDir: string, basePath = '/'): string[] {
  const html = readText(path.join(root, htmlRel));
  const out: string[] = [];
  for (const ref of htmlAssetRefs(html)) {
    const clean = ref.split(/[?#]/)[0]!;
    let rel: string | undefined;
    if (clean.startsWith(basePath)) rel = joinRel(publicDir, clean.slice(basePath.length));
    else if (clean.startsWith('/')) rel = joinRel(publicDir, clean.slice(1));
    else rel = joinRel(path.posix.dirname(htmlRel), clean);
    if (rel && exists(path.join(root, rel))) out.push(rel);
  }
  return out;
}

/** A file name with one of the extensions bundlers emit, as it appears inside another file. */
export const FILE_NAME =
  /[A-Za-z0-9_\-.~@[\]]+\.(?:m?js|cjs|css|json|html?|rsc|map|wasm|woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico|txt|mjs)\b/g;

const SCANNED = /\.(?:m?js|cjs|css|html?)$/;

/**
 * Attaches files that a route's client files mention by name but no manifest lists:
 * a stylesheet imported as a URL (`import href from './docs.css?url'`), a font or image a
 * stylesheet points at, a chunk loaded on demand. Without this a change to such a file
 * belongs to no route. Only hashed file names are followed, because a plain name like
 * `index.js` matches too much. Server files are not scanned: a server bundle mentions
 * every asset of the app.
 */
export function attachReferenced(model: BuildModel): void {
  const owned = new Set<string>();
  for (const r of model.routes) for (const a of r.assets) owned.add(a.file);
  const opaque = new Set(model.opaque.map((o) => o.file));
  const candidates = new Map<string, string[]>();
  for (const rel of listFiles(model.root)) {
    if (owned.has(rel) || rel.endsWith('.map') || model.ignore.some((re) => re.test(rel))) continue;
    const base = path.posix.basename(rel);
    if (!hasHash(base)) continue;
    candidates.set(base, [...(candidates.get(base) ?? []), rel]);
  }
  if (candidates.size === 0) return;

  const mentions = new Map<string, string[]>();
  const mentionedBy = (rel: string): string[] => {
    let found = mentions.get(rel);
    if (found) return found;
    found = [];
    mentions.set(rel, found);
    const abs = path.join(model.root, rel);
    if (!SCANNED.test(rel) || !fs.existsSync(abs)) return found;
    const seen = new Set<string>();
    for (const m of readText(abs).matchAll(FILE_NAME)) {
      const name = m[0];
      // `_name-HASH.js` (Vite manifest keys): also try the name without its leading punctuation.
      for (const key of [name, name.replace(/^[._\-~@]+/, '')]) {
        for (const hit of candidates.get(key) ?? []) {
          if (hit === rel || seen.has(hit)) continue;
          seen.add(hit);
          found.push(hit);
        }
      }
    }
    return found;
  };

  for (const r of model.routes) {
    const have = new Set(r.assets.map((a) => a.file));
    const queue = r.assets.filter((a) => a.role !== 'server' && !opaque.has(a.file)).map((a) => a.file);
    while (queue.length) {
      for (const hit of mentionedBy(queue.shift()!)) {
        if (have.has(hit)) continue;
        have.add(hit);
        r.assets.push({ file: hit, role: hit.endsWith('.css') ? 'css' : 'client' });
        queue.push(hit);
      }
    }
  }
}

export function pushAll(list: RouteAsset[], files: Iterable<string>, role: AssetRole, segment?: string): void {
  for (const file of files) list.push(segment ? { file, role, segment } : { file, role });
}

/** `/shop/cart` → `shop/cart`; `/` → `index`. Used to find prerendered files. */
export function routeToFileStem(route: string): string {
  const trimmed = route.replace(/^\/+|\/+$/g, '');
  return trimmed === '' ? 'index' : trimmed;
}

export function readPackageVersion(...candidates: string[]): string | undefined {
  for (const c of candidates) {
    try {
      const v = (JSON.parse(fs.readFileSync(c, 'utf8')) as { version?: string }).version;
      if (v) return v;
    } catch {
      // keep looking
    }
  }
  return undefined;
}

export interface ViteManifestChunk {
  file: string;
  name?: string;
  src?: string;
  css?: string[];
  assets?: string[];
  imports?: string[];
  dynamicImports?: string[];
  isEntry?: boolean;
  isDynamicEntry?: boolean;
}

/**
 * Logical ids from a Vite `.vite/manifest.json` (or the same shape embedded
 * elsewhere): the source path for entries, `chunk:<name>` for shared chunks.
 * `prefix` is the manifest's output directory relative to the build root.
 */
export function viteManifestIds(
  manifest: Record<string, ViteManifestChunk>,
  prefix: string,
  into: Map<string, string>,
): void {
  const byName = new Map<string, number>();
  for (const c of Object.values(manifest)) if (!c.src && c.name) byName.set(c.name, (byName.get(c.name) ?? 0) + 1);
  for (const c of Object.values(manifest)) {
    const rel = prefix ? `${prefix}/${c.file}` : c.file;
    if (c.src) into.set(rel, c.src);
    else if (c.name && byName.get(c.name) === 1) into.set(rel, `chunk:${c.name}`);
  }
}

/** Every file a Vite manifest entry loads up front: itself, static imports (recursively) and their CSS. */
export function viteClosure(manifest: Record<string, ViteManifestChunk>, key: string): { js: string[]; css: string[] } {
  const js = new Set<string>();
  const css = new Set<string>();
  const seen = new Set<string>();
  const visit = (k: string) => {
    if (seen.has(k)) return;
    seen.add(k);
    const c = manifest[k];
    if (!c) return;
    js.add(c.file);
    for (const s of c.css ?? []) css.add(s);
    for (const i of c.imports ?? []) visit(i);
  };
  visit(key);
  return { js: [...js], css: [...css] };
}
