import path from 'node:path';
import { hashFile, matchRoute, urlPath, type TestViewMap } from '../e2e/map.ts';
import { selectTests } from '../e2e/select.ts';
import { routeMatches } from '../verify.ts';
import type { DiffResult } from '../types.ts';

export interface PlaywrightCase {
  id: string;
  /** Relative to the invocation directory and to Playwright's rootDir respectively. */
  file: string;
  listFile: string;
  project: string;
  titles: string[];
  tags: string[];
  required?: boolean;
  paths: string[];
  complete: boolean;
}

export interface PlaywrightSuite {
  configFile?: string;
  sharded: boolean;
  tests: PlaywrightCase[];
}

export interface PlaywrightMap extends TestViewMap {
  playwright: { configFile?: string; configHash?: string };
}

export function buildPlaywrightMap({
  suite,
  routes,
  projectRoot = process.cwd(),
  basePath = '',
}: {
  suite: PlaywrightSuite;
  routes: string[];
  projectRoot?: string;
  basePath?: string;
}): PlaywrightMap {
  const tests: PlaywrightMap['tests'] = {};
  const prefix = basePath.replace(/\/+$/, '');
  for (const test of suite.tests) {
    const views = new Set<string>();
    const unmatched = new Set<string>();
    for (const pathname of test.paths) {
      let route: string | undefined;
      if (!prefix || pathname === prefix || pathname.startsWith(prefix + '/')) {
        try {
          const address = urlPath(pathname, prefix);
          if (address) route = matchRoute(address, routes);
        } catch {
          /* malformed escapes leave this test unmapped */
        }
      }
      if (route) views.add(route);
      else unmatched.add(pathname);
    }
    tests[test.id] = {
      file: test.file,
      fileHash: hashFile(path.resolve(projectRoot, test.file)),
      views: [...views].sort(),
      unmatched: [...unmatched].sort(),
      complete: test.complete && !tests[test.id],
    };
  }
  const configFile = suite.configFile;
  return {
    schema: 'route-impact/test-views-1',
    createdAt: new Date().toISOString(),
    routes,
    tests,
    playwright: { configFile, configHash: configFile && hashFile(path.resolve(projectRoot, configFile)) },
  };
}

function label(test: PlaywrightCase) {
  return [`[${test.project}]`, test.listFile, ...test.titles].join(' › ');
}

// Playwright's list matches title prefixes, even when two tests have different IDs.
// Never exclude a line that could also suppress a sibling or a nested suite.
function ambiguousLabels(tests: PlaywrightCase[]) {
  const seen = new Set<string>();
  const unsafe = new Set<string>();
  for (const test of tests) {
    const name = label(test);
    if (
      seen.has(name) ||
      !test.titles.length ||
      /[›\r\n]/.test(test.project) ||
      [test.listFile, ...test.titles].some((s) => !s || s.trim() !== s || /[›\r\n]/.test(s))
    )
      unsafe.add(name);
    seen.add(name);
    for (let i = 1; i < test.titles.length; i++) unsafe.add(label({ ...test, titles: test.titles.slice(0, i) }));
  }
  return unsafe;
}

export function selectPlaywrightTests({
  suite,
  diff,
  map,
  projectRoot = process.cwd(),
  changedFiles = [],
}: {
  suite: PlaywrightSuite;
  diff?: DiffResult;
  map?: PlaywrightMap;
  projectRoot?: string;
  changedFiles?: string[];
}) {
  const candidates = suite.tests.map((t) => ({ ...t, tags: t.tags.map((tag) => tag.replace(/^@/, '')) }));
  const config = suite.configFile;
  const configChanged =
    map &&
    (map.playwright.configFile !== config ||
      (config &&
        (!map.playwright.configHash || hashFile(path.resolve(projectRoot, config)) !== map.playwright.configHash)));
  const routes = new Set(diff?.routes.map((r) => r.route));
  // A new static path can take precedence over a previously indexed dynamic route.
  const added = diff?.routes.filter((r) => r.status === 'added') ?? [];
  const unsafe = ambiguousLabels(suite.tests);
  const snapshots = new Set(
    changedFiles.flatMap((file) => {
      const marker = file.indexOf('-snapshots/');
      return marker === -1 ? [] : [file.slice(0, marker)];
    }),
  );
  const forced = new Map<string, string>();
  for (const test of candidates) {
    const t = map?.tests[test.id];
    if (test.required) forced.set(test.id, 'Playwright project dependency or teardown');
    else if (snapshots.has(test.file)) forced.set(test.id, 'Playwright snapshot changed');
    else if (unsafe.has(label(test))) forced.set(test.id, 'ambiguous Playwright test list entry');
    else if (
      t &&
      (!t.fileHash ||
        t.file !== test.file ||
        t.complete !== true ||
        t.unmatched.length ||
        !t.views.length ||
        t.views.some((v) => !routes.has(v) || added.some((r) => routeMatches(r.route, v))))
    ) {
      forced.set(test.id, 'incomplete or stale route mapping');
    }
  }
  const all = suite.sharded ? 'sharded suite' : configChanged ? 'Playwright configuration changed' : undefined;
  const selected = selectTests({
    candidates,
    projectRoot,
    map,
    changedFiles,
    configFile: config,
    diff,
  });
  const runAll = all ?? selected.runAll;
  const reasons = new Map(selected.keep.map((k) => [k.id, k.reason]));
  const keep = [];
  const skip = [];
  for (const t of suite.tests) {
    const entry = { id: t.id, test: label(t) };
    const reason = runAll ?? reasons.get(t.id) ?? forced.get(t.id);
    if (!reason && selected.exclude[t.id]) skip.push({ ...entry, reason: selected.exclude[t.id]! });
    else keep.push({ ...entry, reason: reason ?? 'missing selection' });
  }
  return { runAll, keep, skip };
}
