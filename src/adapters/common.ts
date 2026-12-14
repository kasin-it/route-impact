import fs from 'node:fs';
import path from 'node:path';
import type { AssetRole, BuildModel, RouteAsset } from '../types.ts';
import { exists, joinRel, readText } from '../util/fs.ts';
import { htmlAssetRefs } from '../util/html.ts';
import { importSpecifiers } from '../util/js.ts';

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
export function staticClosure(root: string, start: string[], options: { stopAt?: (rel: string) => boolean } = {}): string[] {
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
export function viteManifestIds(manifest: Record<string, ViteManifestChunk>, prefix: string, into: Map<string, string>): void {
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
