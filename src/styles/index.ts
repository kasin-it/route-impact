// The computed-styles check: open each page of the built app in a browser,
// record the computed style of every element, and compare two such records.
//
// This is the one part of route-impact that runs the app. It is opt-in.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { digest } from '../hashes.ts';
import type { BuildModel, DiffResult, RouteDiff } from '../types.ts';
import { launchBrowser } from './browser.ts';
import { freePort, serveCommand, serveStatic, type Served } from './serve.ts';
import { CAPTURE, compareSnapshots, type PageStyleDiff, type StyleSnapshot } from './snapshot.ts';

export type { PageStyleDiff, StyleChange, StyleSnapshot } from './snapshot.ts';
export { compareSnapshots, describePage } from './snapshot.ts';
export { findBrowser, launchBrowser } from './browser.ts';
export { serveCommand, serveStatic } from './serve.ts';

export interface StylePage {
  /** The address to open, e.g. `/blog/hello`. */
  page: string;
  /** The route it stands for, e.g. `/blog/[slug]`. */
  route: string;
}

/** The computed styles of every visited page of one build. */
export interface StyleSet {
  schema: 'route-impact/styles-1';
  browser: string;
  viewport: { width: number; height: number };
  capturedAt: string;
  pages: Record<string, { route: string; snapshot?: StyleSnapshot; error?: string }>;
  /** Routes that were not opened, and why. */
  skipped: Record<string, string>;
  /** Complete route captures only. Older saved snapshots may omit these. */
  routeHashes?: Record<string, string>;
}

export interface StylesResult {
  pages: PageStyleDiff[];
  /** Routes with at least one page whose computed styles differ. */
  different: string[];
  /** Routes whose pages all have identical computed styles. */
  same: string[];
  /** Routes that could not be compared (no address to open, page failed, missing on one side). */
  unknown: string[];
  notes: string[];
}

export interface PageOptions {
  /** Addresses to open for dynamic routes: `{ "/blog/[slug]": ["/blog/hello"] }`. */
  pages?: Record<string, string[]>;
  /** How many prerendered pages of a dynamic route to open when none are listed. Default 3. */
  pagesPerRoute?: number;
}

const DYNAMIC = /[[\]*:]/;
/** Addresses that are files, not pages. */
const NOT_A_PAGE = /\.(?:xml|json|txt|md|ico|png|jpe?g|gif|svg|webp|avif|pdf|js|css|map|webmanifest|rss|atom)$/i;

/** Which addresses to open for a build: every static route, and examples for dynamic ones. */
export function pagesToVisit(
  model: BuildModel,
  options: PageOptions = {},
): { pages: StylePage[]; skipped: Record<string, string> } {
  const pages: StylePage[] = [];
  const skipped: Record<string, string> = {};
  const perRoute = options.pagesPerRoute ?? 3;
  for (const r of model.routes) {
    if (r.kind !== 'page') continue;
    const listed = options.pages?.[r.route];
    if (listed?.length) {
      for (const page of listed) pages.push({ page, route: r.route });
    } else if (!DYNAMIC.test(r.route)) {
      // Next emits built-in error pages that deliberately return error status codes.
      if (model.framework === 'next' && (r.route === '/404' || r.route === '/500')) continue;
      if (NOT_A_PAGE.test(r.route) || r.route.startsWith('/_')) continue;
      pages.push({ page: r.route, route: r.route });
    } else {
      const prerendered = [...new Set(r.assets.flatMap((a) => (a.page ? [a.page] : [])))]
        .filter((p) => !NOT_A_PAGE.test(p))
        .sort();
      if (!prerendered.length) {
        skipped[r.route] = 'no address to open; list one under "pages" in .route-impact/config.json';
        continue;
      }
      for (const page of prerendered.slice(0, perRoute)) pages.push({ page, route: r.route });
    }
  }
  return { pages, skipped };
}

/** The folder a static build can be served from, if it is one. */
export function staticRoot(model: BuildModel): { dir: string; spa: boolean } | undefined {
  if (model.framework === 'astro' || model.framework === 'static-html') return { dir: model.root, spa: false };
  if (model.framework === 'angular') {
    const dir = path.join(model.root, 'browser');
    if (!fs.existsSync(path.join(model.root, 'server'))) return { dir, spa: true };
    // A fully prerendered Angular build can include a server bundle too.
    const pages = model.routes.filter((r) => r.kind === 'page');
    if (pages.length && pages.every((r) => fs.existsSync(path.join(dir, r.route, 'index.html')))) {
      return { dir, spa: false };
    }
  }
  return undefined;
}

/** The usual way to start the production build of each framework. `{port}` is filled in. */
export function defaultServeCommand(model: BuildModel, projectRoot: string): string | undefined {
  const rel = (p: string) => path.relative(projectRoot, p).split(path.sep).join('/') || '.';
  switch (model.framework) {
    case 'next':
      return 'npx next start -p {port}';
    case 'sveltekit':
      return 'npx vite preview --port {port} --strictPort';
    case 'nuxt':
      return `node ${rel(path.join(model.root, 'server', 'index.mjs'))}`;
    case 'react-router':
      return `npx --no-install react-router-serve ${rel(path.join(model.root, 'server', 'index.js'))}`;
    default:
      return undefined;
  }
}

export interface ServeOptions {
  /** Command that starts the built app. */
  serve?: string;
  /** Address the app answers at. Default: a free local port, passed as `{port}` and `PORT`. */
  url?: string;
}

/** Starts whatever serves `model`: the given command, a static server, or the framework's usual command. */
export async function serveBuild(
  model: BuildModel,
  projectRoot: string | undefined,
  options: ServeOptions = {},
): Promise<Served> {
  const fixed = staticRoot(model);
  if (!options.serve && fixed) return serveStatic(fixed.dir, { spa: fixed.spa });
  if (!projectRoot)
    throw new Error(
      'computed styles need a running app; with two build folders this only works for static sites. Use it in a project set up with route-impact init',
    );
  const command = options.serve ?? defaultServeCommand(model, projectRoot);
  if (!command)
    throw new Error(
      `route-impact does not know how to start a ${model.framework} app; pass --serve "<command>" and --url <address>`,
    );
  const url = options.url ?? `http://localhost:${await freePort()}`;
  return serveCommand(projectRoot, command, url);
}

export interface CaptureOptions extends PageOptions {
  browser?: string;
  /** Pages opened at the same time. Default 4. */
  concurrency?: number;
  width?: number;
  height?: number;
  onProgress?: (done: number, total: number, page: string) => void;
}

/** Opens every page of a running app and records its computed styles. */
export async function captureStyles(
  baseUrl: string,
  model: BuildModel,
  options: CaptureOptions = {},
): Promise<StyleSet> {
  const { pages, skipped } = pagesToVisit(model, options);
  const viewport = { width: options.width ?? 1280, height: options.height ?? 800 };
  const browser = await launchBrowser(options.browser);
  const set: StyleSet = {
    schema: 'route-impact/styles-1',
    browser: browser.version,
    viewport,
    capturedAt: new Date().toISOString(),
    pages: {},
    skipped,
  };
  try {
    let next = 0;
    let done = 0;
    const worker = async () => {
      for (;;) {
        const job = pages[next++];
        if (!job) return;
        try {
          const res = await browser.evaluate<StyleSnapshot & { notHtml?: string }>(
            baseUrl.replace(/\/+$/, '') + job.page,
            CAPTURE,
            viewport,
          );
          if (res.value?.notHtml)
            set.pages[job.page] = { route: job.route, error: `not an HTML page (${res.value.notHtml})` };
          else set.pages[job.page] = { route: job.route, snapshot: { status: res.status, ...res.value } };
        } catch (e) {
          set.pages[job.page] = { route: job.route, error: (e as Error).message };
        }
        options.onProgress?.(++done, pages.length, job.page);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(options.concurrency ?? 4, pages.length)) }, worker));
  } finally {
    await browser.close();
  }
  return set;
}

/** Serves a build, records its styles, and stops the server again. */
export async function captureBuild(
  model: BuildModel,
  projectRoot: string | undefined,
  options: CaptureOptions & ServeOptions = {},
): Promise<StyleSet> {
  const served = await serveBuild(model, projectRoot, options);
  try {
    return await captureStyles(served.url, model, options);
  } finally {
    await served.stop();
  }
}

/**
 * Local static servers get distinct ports and browser profiles. Custom and
 * framework servers may share ports or other state and must run in order.
 */
export async function capturePair(
  base: BuildModel,
  head: BuildModel,
  options: CaptureOptions & ServeOptions,
  baseRoot?: string,
  headRoot?: string,
): Promise<{ base: StyleSet; head: StyleSet }> {
  if (options.serve || options.url || options.concurrency !== undefined || !staticRoot(base) || !staticRoot(head)) {
    return { base: await captureBuild(base, baseRoot, options), head: await captureBuild(head, headRoot, options) };
  }
  // Wait for both browsers and servers to close even when one side fails.
  const [a, b] = await Promise.allSettled([
    captureBuild(base, baseRoot, options),
    captureBuild(head, headRoot, options),
  ]);
  if (a.status === 'rejected') throw a.reason;
  if (b.status === 'rejected') throw b.reason;
  return { base: a.value, head: b.value };
}

/** Hash each route's sampled pages in URL order, independent of browser completion order. */
export function styleHashes(set: StyleSet): Record<string, string> {
  const grouped = new Map<string, string[]>();
  const incomplete = new Set(Object.keys(set.skipped));
  for (const page of Object.keys(set.pages).sort()) {
    const { route, snapshot, error } = set.pages[page]!;
    if (error || !snapshot || snapshot.truncated || (snapshot.status ?? 0) >= 400) {
      incomplete.add(route);
      continue;
    }
    let hashes = grouped.get(route);
    if (!hashes) grouped.set(route, (hashes = []));
    hashes.push(digest([page, snapshot.status, snapshot.props, snapshot.base, snapshot.elements]));
  }
  const result = new Map<string, string>();
  for (const [route, hashes] of grouped) if (!incomplete.has(route)) result.set(route, digest(hashes));
  return Object.fromEntries(result);
}

export function saveStyleSet(file: string, set: StyleSet): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify({ ...set, routeHashes: styleHashes(set) })));
}

export function loadStyleSet(file: string): StyleSet | undefined {
  try {
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as StyleSet;
  } catch {
    return undefined;
  }
}

/** Compares the styles of two builds, page by page, and sums them up per route. */
export function compareStyleSets(before: StyleSet, after: StyleSet): StylesResult {
  return compareHashedStyles(before, after, styleHashes(before), styleHashes(after));
}

function compareHashedStyles(
  before: StyleSet,
  after: StyleSet,
  baseHashes: Record<string, string>,
  headHashes: Record<string, string>,
): StylesResult {
  const pages: PageStyleDiff[] = [];
  const empty = (page: string, route: string, status: PageStyleDiff['status'], error?: string): PageStyleDiff => ({
    page,
    route,
    status,
    elements: 0,
    changedElements: 0,
    addedElements: 0,
    removedElements: 0,
    changes: [],
    properties: [],
    ...(error ? { error } : {}),
  });
  for (const page of [...new Set([...Object.keys(before.pages), ...Object.keys(after.pages)])].sort()) {
    const a = before.pages[page];
    const b = after.pages[page];
    const route = (b ?? a)!.route;
    if (!a || !b) pages.push(empty(page, route, a ? 'removed' : 'added'));
    else if (a.route !== b.route) {
      pages.push(empty(page, a.route, 'removed'), empty(page, b.route, 'added'));
    } else if (!a.snapshot || !b.snapshot || a.error || b.error)
      pages.push(empty(page, route, 'failed', a.error ?? b.error));
    else if (a.snapshot.status === b.snapshot.status && (a.snapshot.status ?? 0) >= 400) {
      pages.push(empty(page, route, 'failed', `both requests returned HTTP ${a.snapshot.status}`));
    } else if (baseHashes[route] && baseHashes[route] === headHashes[route]) {
      pages.push({ ...empty(page, route, 'same'), elements: a.snapshot.elements.length });
    } else pages.push(compareSnapshots(page, route, a.snapshot, b.snapshot));
  }
  const byRoute = new Map<string, PageStyleDiff[]>();
  for (const p of pages) byRoute.set(p.route, [...(byRoute.get(p.route) ?? []), p]);
  const result: StylesResult = { pages, different: [], same: [], unknown: [], notes: [] };
  for (const p of pages) if (p.status === 'failed') result.notes.push(`${p.page} could not be compared: ${p.error}`);
  for (const [route, list] of byRoute) {
    if (list.some((p) => p.status === 'different')) result.different.push(route);
    else if (list.every((p) => p.status === 'same')) result.same.push(route);
    else result.unknown.push(route);
  }
  for (const [route, why] of Object.entries({ ...before.skipped, ...after.skipped })) {
    if (!byRoute.has(route)) result.unknown.push(route);
    result.notes.push(`${route} was not opened: ${why}`);
  }
  if (before.browser !== after.browser) {
    result.notes.push(
      `the two sets of styles were read with different browsers (${before.browser} and ${after.browser}); differences may come from the browser. Save the checkpoint again with the current one.`,
    );
  }
  if (before.viewport.width !== after.viewport.width || before.viewport.height !== after.viewport.height) {
    result.notes.push('the two sets of styles were read at different window sizes');
  }
  result.unknown = [...new Set(result.unknown)];
  return result;
}

/** Adds the browser comparison while preserving the original file-based summary. */
export function withStyles(diff: DiffResult, base: StyleSet, head: StyleSet): DiffResult {
  // SDK callers may have edited a loaded snapshot. Derive hashes from the current data.
  const baseHashes = styleHashes(base);
  const headHashes = styleHashes(head);
  const styles = compareHashedStyles(base, head, baseHashes, headHashes);
  const status = new Map<string, RouteDiff['styles']>();
  for (const key of ['same', 'different', 'unknown'] as const) {
    for (const route of styles[key]) status.set(route, key);
  }
  const routes = diff.routes.map((r) => ({
    ...r,
    styles: status.get(r.route) ?? 'unknown',
    baseStyleHash: baseHashes[r.route],
    headStyleHash: headHashes[r.route],
  }));
  return { ...diff, styles, routes };
}
