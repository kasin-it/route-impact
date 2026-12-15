// What a page looks like to the browser: the computed style of every element.

/**
 * One page. To keep it small, `base` holds the most common value of each
 * property on the page and every element lists only where it differs.
 */
export interface StyleSnapshot {
  /** HTTP status of the page. */
  status?: number;
  /** Property names, in the browser's order. */
  props: string[];
  /** Most common value of each property, by index into `props`. */
  base: string[];
  /** Element path → `[property index, value, property index, value, …]`. */
  elements: Array<[string, Array<number | string>]>;
  /** True when the page had more elements than are recorded. */
  truncated?: boolean;
}

export interface StyleChange {
  /** Where the element sits: `html>body:1>main:1>h1:1`. */
  element: string;
  property: string;
  before: string;
  after: string;
}

export interface PageStyleDiff {
  /** The address that was opened. */
  page: string;
  /** The route it belongs to. */
  route: string;
  status: 'same' | 'different' | 'added' | 'removed' | 'failed';
  /** Elements present in both versions. */
  elements: number;
  /** Elements whose computed style differs. */
  changedElements: number;
  addedElements: number;
  removedElements: number;
  /** The first few differences. */
  changes: StyleChange[];
  /** Properties that differ, most frequent first. */
  properties: string[];
  error?: string;
}

/** How many elements of a page are recorded at most. */
export const MAX_ELEMENTS = 20_000;

/**
 * Runs inside the page. Waits until the page stops changing (fonts, images,
 * client-side rendering), then reads `getComputedStyle` of every element.
 * Written as a string because it is sent to the browser, not run by Node.
 */
export const CAPTURE = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (document.contentType !== 'text/html') return { notHtml: document.contentType };
  try { await Promise.race([document.fonts.ready, sleep(5000)]); } catch {}
  const pending = [...document.images].filter((img) => !img.complete && img.loading !== 'lazy');
  await Promise.race([Promise.all(pending.map((img) => new Promise((r) => { img.addEventListener('load', r); img.addEventListener('error', r); }))), sleep(4000)]);
  // Quiet for 400 ms, or 8 seconds at most.
  await new Promise((resolve) => {
    let timer;
    const done = () => { observer.disconnect(); clearTimeout(timer); clearTimeout(cap); resolve(); };
    const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 400); });
    observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    timer = setTimeout(done, 400);
    const cap = setTimeout(done, 8000);
  });
  for (const animation of document.getAnimations()) { try { animation.finish(); } catch {} }
  await new Promise((r) => requestAnimationFrame(() => r()));

  const SKIP = new Set(['script', 'style', 'link', 'meta', 'title', 'head', 'noscript', 'template', 'base']);
  const props = [...getComputedStyle(document.documentElement)];
  // The local server gets a fresh port on each run. Keep the path and query of
  // same-origin CSS URLs, and leave URLs from other origins intact.
  const localUrl = 'url("' + location.origin + '/';
  const read = (style, prop) => {
    const value = style.getPropertyValue(prop);
    return value.includes(localUrl) ? value.replaceAll(localUrl, 'url("/') : value;
  };
  const paths = [];
  const values = [];
  let truncated = false;
  const walk = (el, path) => {
    if (paths.length >= ${MAX_ELEMENTS}) { truncated = true; return; }
    const style = getComputedStyle(el);
    paths.push(path);
    values.push(props.map((p) => read(style, p)));
    const seen = {};
    for (const child of el.children) {
      const tag = child.localName;
      if (SKIP.has(tag)) continue;
      seen[tag] = (seen[tag] || 0) + 1;
      walk(child, path + '>' + tag + ':' + seen[tag]);
    }
  };
  walk(document.documentElement, 'html');
  const base = props.map((_, i) => {
    const counts = new Map();
    let best = '';
    let bestCount = 0;
    for (const row of values) {
      const n = (counts.get(row[i]) || 0) + 1;
      counts.set(row[i], n);
      if (n > bestCount) { best = row[i]; bestCount = n; }
    }
    return best;
  });
  const elements = paths.map((path, e) => {
    const own = [];
    const row = values[e];
    for (let i = 0; i < row.length; i++) if (row[i] !== base[i]) own.push(i, row[i]);
    return [path, own];
  });
  return { props, base, elements, truncated };
})()`;

/** Sizes the browser derives from the layout; they follow from other changes. */
const DERIVED = new Set(['width', 'height', 'inline-size', 'block-size', 'perspective-origin', 'transform-origin']);

function expand(snapshot: StyleSnapshot): Map<string, Map<number, string>> {
  const out = new Map<string, Map<number, string>>();
  for (const [path, own] of snapshot.elements) {
    const map = new Map<number, string>();
    for (let i = 0; i + 1 < own.length; i += 2) map.set(own[i] as number, own[i + 1] as string);
    out.set(path, map);
  }
  return out;
}

/** Compares the computed styles of one page in two versions of the app. */
export function compareSnapshots(
  page: string,
  route: string,
  before: StyleSnapshot,
  after: StyleSnapshot,
  maxChanges = 8,
): PageStyleDiff {
  const a = expand(before);
  const b = expand(after);
  // The two snapshots may come from different browser versions: compare the properties both know.
  const indexB = new Map(after.props.map((p, i) => [p, i]));
  const shared: Array<[name: string, ia: number, ib: number]> = [];
  before.props.forEach((name, ia) => {
    const ib = indexB.get(name);
    if (ib !== undefined) shared.push([name, ia, ib]);
  });
  const diff: PageStyleDiff = {
    page,
    route,
    status: 'same',
    elements: 0,
    changedElements: 0,
    addedElements: 0,
    removedElements: 0,
    changes: [],
    properties: [],
  };
  const counts = new Map<string, number>();
  const derived: StyleChange[] = [];
  for (const [path, ownA] of a) {
    const ownB = b.get(path);
    if (!ownB) {
      diff.removedElements++;
      continue;
    }
    diff.elements++;
    let changed = false;
    for (const [name, ia, ib] of shared) {
      const va = ownA.get(ia) ?? before.base[ia]!;
      const vb = ownB.get(ib) ?? after.base[ib]!;
      if (va === vb) continue;
      changed = true;
      counts.set(name, (counts.get(name) ?? 0) + 1);
      const list = DERIVED.has(name) ? derived : diff.changes;
      if (list.length < maxChanges) list.push({ element: path, property: name, before: va, after: vb });
    }
    if (changed) diff.changedElements++;
  }
  for (const path of b.keys()) if (!a.has(path)) diff.addedElements++;
  diff.changes.push(...derived.slice(0, maxChanges - diff.changes.length));
  diff.properties = [...counts].sort((x, y) => y[1] - x[1]).map(([name]) => name);
  if (before.status !== after.status) {
    diff.status = 'different';
    diff.changes.unshift({
      element: '(page)',
      property: 'HTTP status',
      before: String(before.status ?? '?'),
      after: String(after.status ?? '?'),
    });
  }
  if (diff.changedElements || diff.addedElements || diff.removedElements) diff.status = 'different';
  if (diff.status === 'same' && (before.truncated || after.truncated)) {
    diff.status = 'failed';
    diff.error = `page exceeded the limit of ${MAX_ELEMENTS} elements`;
  }
  return diff;
}

/** One line for a report: what differs on the page. */
export function describePage(diff: PageStyleDiff): string {
  if (diff.status === 'same') return `${diff.page}: computed styles are identical (${diff.elements} elements)`;
  if (diff.status === 'failed') return `${diff.page}: could not be read: ${diff.error ?? 'unknown error'}`;
  if (diff.status === 'added') return `${diff.page}: only in the new version`;
  if (diff.status === 'removed') return `${diff.page}: only in the old version`;
  const parts: string[] = [];
  if (diff.changedElements) parts.push(`${diff.changedElements} of ${diff.elements} elements differ`);
  if (diff.addedElements) parts.push(`${diff.addedElements} new`);
  if (diff.removedElements) parts.push(`${diff.removedElements} gone`);
  const first = diff.changes[0];
  // SVG paths and embedded images can be thousands of characters long. JSON retains the full values.
  const short = (value: string) => (value.length > 100 ? value.slice(0, 99) + '…' : value);
  const example = first
    ? `; e.g. ${first.element.split('>').slice(-2).join('>')} ${first.property}: ${short(first.before)} → ${short(first.after)}`
    : '';
  return `${diff.page}: ${parts.join(', ') || 'differs'}${example}`;
}
