import path from 'node:path';
import type { DiffResult } from '../types.ts';
import { routeMatches } from '../verify.ts';
import type { E2EListPair } from './types.ts';
import { hashFile, type TestViewMap } from './map.ts';

export interface SelectCandidate {
  id: string;
  file: string;
  tags?: readonly string[];
  setupFile?: string;
  setupFiles?: readonly string[];
  source?: { file: string; line: number };
}

// The list's id identifies a test/target pair. Reports and filters use a
// single test ID across targets, formed from the file and RFC 3986 titles.
export function listCandidates(pairs: E2EListPair[]): SelectCandidate[] {
  const tests = new Map<string, SelectCandidate>();
  for (const pair of pairs) {
    if (pair.kind === 'setup') continue;
    const titles = pair.titlePath?.map((t) =>
      encodeURIComponent(t.normalize('NFC')).replace(
        /[!'()*]/g,
        (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
      ),
    );
    const id = titles?.length ? [pair.file, ...titles].join('::') : pair.id;
    if (!id || !pair.file) throw new Error('invalid e2e list entry');
    tests.set(id, { id, file: pair.file, tags: pair.tags, source: pair.source });
  }
  return [...tests.values()];
}

export interface SelectOptions {
  diff: DiffResult | undefined;
  map: TestViewMap | undefined;
  /** The tests e2e would run (from a TestFilter call or `e2e list --reporter json`). Defaults to every test in the map. */
  candidates?: SelectCandidate[];
  /** Files changed since the base commit, relative to `projectRoot`. */
  changedFiles?: readonly string[];
  /** Project root, to hash test files and spot tests edited since indexing. */
  projectRoot?: string;
  /** The e2e config file, relative to `projectRoot`; a change to it runs every test. */
  configFile?: string;
  /** Changed files matching any of these run every test (lockfiles and e2e config by default). */
  runAllOn?: RegExp[];
  /** Changed files that belong to no route: run every test (default) or ignore them. */
  unattributed?: 'run-all' | 'ignore';
}

export interface Selection {
  /** Set when every test must run, with the reason. */
  runAll?: string;
  /** Tests to run, with why. */
  keep: Array<{ id: string; reason: string; relevance: number }>;
  /** Tests safe to leave out, by id, with the reason e2e shows. */
  exclude: Record<string, string>;
  relevance: Record<string, number>;
  /** Kept tests whose replay recordings sit on changed views: expect REPLAY_STALE under --strict-cache. */
  rerecord: Array<{ id: string; file: string; line?: number; recordings: string[] }>;
  note: string;
}

const DEFAULT_RUN_ALL = [
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|deno\.lock)$/,
  /(^|\/)e2e\.config\.[cm]?[jt]s$/,
];

/**
 * Decides which e2e tests can be left out because every view they visit has
 * identical build output. Fails open: anything unknown keeps the test.
 */
export function selectTests(options: SelectOptions): Selection {
  const { diff, map } = options;
  const candidates: SelectCandidate[] =
    options.candidates ?? Object.entries(map?.tests ?? {}).map(([id, t]) => ({ id, file: t.file, source: t.source }));
  const all = (reason: string): Selection => ({
    runAll: reason,
    keep: candidates.map((c) => ({ id: c.id, reason, relevance: 0 })),
    exclude: {},
    relevance: {},
    rerecord: [],
    note: `route-impact: running every test (${reason})`,
  });

  if (!diff) return all('route diff unavailable');
  if (!map) return all('no test→view map; run an indexed full run first');
  const changedFiles = options.changedFiles ?? [];
  const runAllOn = options.runAllOn ?? DEFAULT_RUN_ALL;
  const trigger = changedFiles.find(
    (f) => runAllOn.some((re) => re.test(f)) || (options.configFile && f === options.configFile),
  );
  if (trigger) return all(`${trigger} changed`);
  if ((options.unattributed ?? 'run-all') === 'run-all' && diff.unattributed.length) {
    return all(
      `changed build output outside any route: ${diff.unattributed[0]!.id}${diff.unattributed.length > 1 ? ` (+${diff.unattributed.length - 1})` : ''}`,
    );
  }

  const known = new Set(diff.routes.map((r) => r.route));
  const changed = diff.routes
    .filter((r) => r.styles === 'different' || r.status === 'changed' || r.status === 'added' || r.status === 'removed')
    .map((r) => r.route);
  const unknown = diff.routes.filter((r) => r.status === 'indeterminate').map((r) => r.route);
  const changedSet = new Set(changedFiles.map((f) => f.normalize('NFC')));
  const sel: Selection = { keep: [], exclude: {}, relevance: {}, rerecord: [], note: '' };
  const keep = (c: SelectCandidate, reason: string, relevance: number) => {
    sel.keep.push({ id: c.id, reason, relevance });
    if (relevance > 0) sel.relevance[c.id] = relevance;
  };

  for (const c of candidates) {
    const t = map.tests[c.id];
    const tags = c.tags ?? [];
    const tagged = tags.filter((tag) => tag.startsWith('route:')).map((tag) => tag.slice('route:'.length));
    const touched = (f?: string) => !!f && changedSet.has(f.normalize('NFC'));
    if (tagged.includes('*')) {
      keep(c, 'tagged route:* (covers every page)', 0.5);
      continue;
    }
    if (
      touched(c.file) ||
      touched(c.setupFile) ||
      (c.setupFiles ?? []).some(touched) ||
      changedFiles.some((f) => f.startsWith(c.file.replace(/\.[^.]+$/, '') + '-snapshots/'))
    ) {
      keep(c, 'test or its setup changed', 1);
      continue;
    }
    if (!t) {
      keep(c, 'no view mapping (not seen in the indexed run)', 0.5);
      continue;
    }
    if (options.projectRoot && t.fileHash && hashFile(path.join(options.projectRoot, c.file)) !== t.fileHash) {
      keep(c, 'test edited since indexing', 1);
      continue;
    }
    if (t.file !== c.file || t.views.some((v) => !known.has(v))) {
      keep(c, 'stale view mapping', 0.5);
      continue;
    }
    if (!t.complete) {
      keep(c, 'partial view mapping (test did not pass in the indexed run)', 0.5);
      continue;
    }
    const views = [...new Set([...t.views, ...tagged])];
    const hit = views.filter((v) => changed.some((r) => r === v || routeMatches(v, r)));
    const maybe = views.filter((v) => unknown.some((r) => r === v || routeMatches(v, r)));
    if (hit.length) {
      keep(c, `visits changed view ${hit.join(', ')}`, 1);
      const stale = (t.recordings ?? []).filter((r) => r.views.some((v) => hit.includes(v))).map((r) => r.file);
      if (stale.length)
        sel.rerecord.push({ id: c.id, file: c.file, line: (c.source ?? t.source)?.line, recordings: stale });
    } else if (maybe.length) {
      keep(c, `visits possibly changed view ${maybe.join(', ')}`, 0.5);
    } else if (views.length === 0) {
      keep(c, 'visited no known route in the indexed run', 0.5);
    } else {
      sel.exclude[c.id] =
        `route-impact: visits only unchanged views (${views.slice(0, 4).join(', ')}${views.length > 4 ? ', …' : ''})`;
    }
  }
  sel.note = `route-impact kept ${sel.keep.length} of ${candidates.length} tests (changed: ${changed.join(', ') || 'none'}; indeterminate: ${unknown.join(', ') || 'none'})`;
  return sel;
}

/** `file:line` positionals for `npx e2e run`, one per kept test (falls back to the file when the line is unknown). */
export function selectionArgs(selection: Selection, candidates: SelectCandidate[], map?: TestViewMap): string[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const out = new Set<string>();
  for (const k of selection.keep) {
    const c = byId.get(k.id);
    const src = c?.source ?? map?.tests[k.id]?.source;
    const file = c?.file ?? map?.tests[k.id]?.file;
    if (src?.line && src.file) out.add(`${src.file}:${src.line}`);
    else if (file) out.add(file);
  }
  return [...out];
}
