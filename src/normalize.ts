import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { checkpointChecksum, digest, readHashes, writeHashes } from './hashes.ts';
import type { BuildModel } from './types.ts';
import { isTextFile, listFiles } from './util/fs.ts';
import { fileNameSpans, hasHash, stripHashPath } from './util/names.ts';

/** Files never compared: source maps (they follow their JS file) and OS/editor junk. */
const ALWAYS_IGNORE = [/\.map$/, /(^|\/)\.DS_Store$/, /(^|\/)Thumbs\.db$/];

/**
 * Subresource-integrity values (`sha384-…`). They hash a file's raw bytes, hashed
 * names inside it included, so they change whenever any file the target mentions is
 * renamed. The target file is compared directly; the integrity value adds nothing.
 */
const INTEGRITY = /\bsha(256|384|512)-[A-Za-z0-9+/]{43,}={0,2}/g;

export interface FileFacts {
  rel: string;
  /** Logical id, stable across builds. Anonymous files get `<group>@<content hash>`. */
  id: string;
  /** Hash of the normalized content. */
  hash: string;
  anonymous: boolean;
}

export interface NormalizedBuild {
  model: BuildModel;
  files: Map<string, FileFacts>;
  byId: Map<string, FileFacts>;
  /** Hash of each route's normalized dependencies, keyed by route pattern. */
  routeHashes: Record<string, string>;
  /** Normalized text of a file (recomputed on demand; used to explain changes). */
  text(rel: string): string | undefined;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sha(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex').slice(0, 16);
}

/**
 * Gives every file in a build a stable logical id and a hash of its content
 * with all hashed file names, build ids and other per-build noise replaced by
 * tokens. Two builds of the same source then hash identically even when the
 * bundler renamed every chunk.
 */
export function normalizeBuild(model: BuildModel): NormalizedBuild {
  return normalize(model);
}

export function normalizeCheckpoint(model: BuildModel, file: string, mode: 'read' | 'save' = 'read'): NormalizedBuild {
  return normalize(model, { file, save: mode === 'save' });
}

function prepare(model: BuildModel, rels: string[]) {
  const tokens = model.volatileTokens.filter((t) => t.length >= 4);
  const tokenRe = tokens.length ? new RegExp(tokens.map(escapeRe).join('|'), 'g') : undefined;
  const pathKey = (rel: string) => (tokenRe ? rel.replace(tokenRe, '<build>') : rel);

  // 1. Proposed ids: adapter hint, else the path with hashes stripped.
  const proposed = new Map<string, string>();
  for (const rel of rels) {
    const key = pathKey(rel);
    proposed.set(rel, model.logicalIds.get(rel) ?? (hasHash(key) ? stripHashPath(key) : key));
  }
  const counts = new Map<string, number>();
  for (const id of proposed.values()) counts.set(id, (counts.get(id) ?? 0) + 1);

  // 2. Substitution table: hashed basename → token naming its logical id.
  const subst = new Map<string, string>();
  let longestName = 0;
  for (const rel of rels) {
    const base = path.posix.basename(rel);
    const id = proposed.get(rel)!;
    const named = model.logicalIds.has(rel) || hasHash(base);
    if (!named || subst.has(base)) continue;
    longestName = Math.max(longestName, base.length);
    subst.set(base, counts.get(id)! > 1 ? `⟨anon:${id}⟩` : `⟨${id}⟩`);
  }
  const replaceName = (m: string): string => {
    const hit = subst.get(m);
    if (hit) return hit;
    // `_HASH.js` (Vite manifest keys) or `foo.bar-HASH.js` where only the tail is a file: retry on shorter suffixes.
    for (let i = Math.max(0, m.length - longestName - 1); i < m.length - 1; i++) {
      if (!'._-~@]'.includes(m[i]!)) continue;
      const sub = subst.get(m.slice(i + 1));
      if (sub) return m.slice(0, i + 1) + sub;
    }
    return m;
  };

  const replaceNames = (text: string): string => {
    let output = '';
    let cursor = 0;
    for (const [start, end] of fileNameSpans(text)) {
      const name = text.slice(start, end);
      const replacement = replaceName(name);
      if (replacement === name) continue;
      output += text.slice(cursor, start) + replacement;
      cursor = end;
    }
    return cursor ? output + text.slice(cursor) : text;
  };

  const normalizeText = (rel: string, text: string): string => {
    for (const { pattern, replacement, files } of model.volatilePatterns) {
      if (!files || files.test(rel)) text = text.replace(pattern, replacement);
    }
    if (tokenRe) text = text.replace(tokenRe, '⟨build⟩');
    if (subst.size) text = replaceNames(text);
    if (text.includes('sha')) text = text.replace(INTEGRITY, 'sha$1-⟨integrity⟩');
    if (!text.includes('sourceMappingURL=')) return text;
    return text.replace(/\/[/*][#@] sourceMappingURL=[^\s*]+(?:\s*\*\/)?/g, '');
  };

  return { proposed, counts, normalizeText };
}

function textReader(
  model: BuildModel,
  files: Map<string, FileFacts>,
  normalizeText?: ReturnType<typeof prepare>['normalizeText'],
) {
  return (rel: string) => {
    if (!files.has(rel)) return undefined;
    const buf = fs.readFileSync(path.join(model.root, rel));
    if (!isTextFile(rel, buf)) return undefined;
    normalizeText ??= prepare(model, [...files.keys()]).normalizeText;
    return normalizeText(rel, buf.toString('utf8'));
  };
}

/** Reattach the on-demand text reader to the index received from the worker. */
export function restoreBuild(
  model: BuildModel,
  index: Pick<NormalizedBuild, 'files' | 'routeHashes'>,
): NormalizedBuild {
  const { files, routeHashes } = index;
  const byId = new Map<string, FileFacts>();
  for (const facts of files.values()) byId.set(facts.id, facts);
  return { model, files, byId, routeHashes, text: textReader(model, files) };
}

function normalize(model: BuildModel, checkpoint?: { file: string; save: boolean }): NormalizedBuild {
  const ignore = [...ALWAYS_IGNORE, ...model.ignore];
  const rels = listFiles(model.root).filter((rel) => !ignore.some((re) => re.test(rel)));
  const { proposed, counts, normalizeText } = prepare(model, rels);
  const checksum = checkpoint?.save ? checkpointChecksum(model, rels) : undefined;
  const hashFile = (rel: string) => {
    const buf = fs.readFileSync(path.join(model.root, rel));
    checksum?.add(buf);
    return sha(isTextFile(rel, buf) ? normalizeText(rel, buf.toString('utf8')) : buf);
  };

  const cached = checkpoint && !checkpoint.save ? readHashes(checkpoint.file, model, rels) : undefined;
  const files = new Map<string, FileFacts>();
  const byId = new Map<string, FileFacts>();
  for (const [index, rel] of rels.entries()) {
    const hash = cached?.files[index] ?? hashFile(rel);
    const base = proposed.get(rel)!;
    const anonymous = counts.get(base)! > 1;
    let id = anonymous ? `${base}@${hash.slice(0, 10)}` : base;
    // Two anonymous files with identical content: keep ids unique.
    for (let n = 2; byId.has(id); n++) id = `${base}@${hash.slice(0, 10)}#${n}`;
    const facts: FileFacts = { rel, id, hash, anonymous };
    files.set(rel, facts);
    byId.set(id, facts);
  }

  const routeHashes =
    cached?.routes ??
    Object.fromEntries(
      model.routes.map(({ route, assets }) => {
        const ids = new Set<string>();
        for (const asset of assets) {
          const facts = files.get(asset.file);
          if (facts) ids.add(facts.id);
        }
        // Ordering and duplicate references can differ even on clean rebuilds.
        return [route, digest([...ids].sort().map((id) => [id, byId.get(id)!.hash]))];
      }),
    );
  if (checkpoint && checksum) {
    writeHashes(checkpoint.file, checksum, { files: [...files.values()].map((f) => f.hash), routes: routeHashes });
  }
  return {
    model,
    files,
    byId,
    routeHashes,
    text: textReader(model, files, normalizeText),
  };
}

/**
 * Splits non-minified bundler output into per-source-module blocks using the
 * `//#region <path>` … `//#endregion` markers Rolldown/Vite 8 emit, and the
 * `// <path>` banners esbuild emits. Returns source path → content hash.
 */
export function moduleRegions(text: string): Map<string, string> {
  const out = new Map<string, string[]>();
  const push = (key: string, body: string) => {
    const list = out.get(key) ?? [];
    list.push(body);
    out.set(key, list);
  };
  const regionRe = /\/\/#region ([^\n]+)\n([\s\S]*?)\/\/#endregion/g;
  let found = false;
  for (const m of text.matchAll(regionRe)) {
    found = true;
    push(m[1]!.trim(), m[2]!);
  }
  if (!found) {
    // esbuild and Rolldown (non-minified): each module starts with a `// path/to/file.ts` line;
    // virtual modules look like `// \0virtual:name`.
    const parts = text.split(/^\/\/ ((?:\\0|\0)?[^\s]*[/:][^\s]*)$/m);
    for (let i = 1; i + 1 < parts.length; i += 2) push(parts[i]!.replace(/^(?:\\0|\0)/, '\0'), parts[i + 1]!);
  }
  const hashed = new Map<string, string>();
  for (const [k, bodies] of out) hashed.set(k, sha(bodies.join('\n')));
  return hashed;
}

/** Source modules whose block differs between two versions of a file. */
export function changedRegions(before: string | undefined, after: string | undefined): string[] | undefined {
  if (before === undefined || after === undefined) return undefined;
  const a = moduleRegions(before);
  const b = moduleRegions(after);
  if (a.size === 0 && b.size === 0) return undefined;
  const changed: string[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) if (a.get(key) !== b.get(key)) changed.push(key);
  return changed.sort();
}

interface RawSourceMap {
  sources?: string[];
  sourcesContent?: Array<string | null>;
  sections?: Array<{ map?: RawSourceMap }>;
}

function cleanSourceName(s: string): string {
  return s
    .replace(/^(?:webpack|turbopack):\/\/\/?(?:_N_E\/)?/, '')
    .replace(/^\[project\]\//, '')
    .replace(/^(?:\.\.?\/)+/, '')
    .replace(/\?.*$/, '');
}

/** Source path → hash of its original content, from a file's source map (`sourcesContent`). */
export function sourceMapContents(root: string, rel: string): Map<string, string> | undefined {
  let mapRel = `${rel}.map`;
  const abs = path.join(root, rel);
  if (!fs.existsSync(path.join(root, mapRel))) {
    if (!fs.existsSync(abs)) return undefined;
    const m = /\/[/*][#@] sourceMappingURL=([^\s*]+)/.exec(fs.readFileSync(abs, 'utf8').slice(-2000));
    if (!m || m[1]!.startsWith('data:')) return undefined;
    mapRel = path.posix.join(path.posix.dirname(rel), m[1]!);
    if (!fs.existsSync(path.join(root, mapRel))) return undefined;
  }
  let raw: RawSourceMap;
  try {
    raw = JSON.parse(fs.readFileSync(path.join(root, mapRel), 'utf8')) as RawSourceMap;
  } catch {
    return undefined;
  }
  const out = new Map<string, string>();
  const visit = (map: RawSourceMap) => {
    for (const section of map.sections ?? []) if (section.map) visit(section.map);
    (map.sources ?? []).forEach((src, i) => {
      const content = map.sourcesContent?.[i];
      if (typeof content === 'string') out.set(cleanSourceName(src), sha(content));
    });
  };
  visit(raw);
  return out.size ? out : undefined;
}

/**
 * Source modules that changed between two versions of an output file: module
 * markers in the code first, then the files' source maps.
 */
export function changedSources(
  a: NormalizedBuild,
  relA: string,
  b: NormalizedBuild,
  relB: string,
): string[] | undefined {
  if (/\.html?$/.test(relB)) return changedHtmlParts(a.text(relA), b.text(relB));
  const regions = changedRegions(a.text(relA), b.text(relB));
  if (regions?.length) return regions;
  const ma = sourceMapContents(a.model.root, relA);
  const mb = sourceMapContents(b.model.root, relB);
  if (!ma || !mb) return regions;
  const changed: string[] = [];
  for (const key of new Set([...ma.keys(), ...mb.keys()])) if (ma.get(key) !== mb.get(key)) changed.push(key);
  return changed.length ? changed.sort() : regions;
}

/** Which parts of an HTML page changed: inline styles, inline scripts, asset references, or the markup itself. */
export function changedHtmlParts(before: string | undefined, after: string | undefined): string[] | undefined {
  if (before === undefined || after === undefined) return undefined;
  const parts = (html: string) => {
    const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    const scripts = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
      .map((m) => m[1])
      .join('\n');
    const refs = [...html.matchAll(/<(?:script|link)\b[^>]*>/gi)].map((m) => m[0]).join('\n');
    const markup = html.replace(/<style[^>]*>[\s\S]*?<\/style>|<script[^>]*>[\s\S]*?<\/script>|<link\b[^>]*>/gi, '');
    return { 'inline <style>': styles, 'inline <script>': scripts, 'script/stylesheet tags': refs, markup };
  };
  const a = parts(before);
  const b = parts(after);
  return (Object.keys(a) as Array<keyof typeof a>).filter((k) => a[k] !== b[k]).map((k) => `(html) ${k}`);
}
