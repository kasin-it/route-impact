import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { routeMatches } from '../verify.ts';
import type { E2ECacheEntry, E2EReport } from './types.ts';

/** What one e2e test visits, as route patterns from the build. */
export interface TestViews {
  file: string;
  source?: { file: string; line: number };
  /** sha256 of the test file when it was indexed; a different hash later means the test was edited. */
  fileHash?: string;
  /** Route patterns the test visited (app.open, screens, navigations, replay recordings). */
  views: string[];
  /** Visited paths that matched no route in the build (external pages, API calls, typos). */
  unmatched: string[];
  /** False when the indexed run didn't finish the test (failed early, skipped...): its views may be incomplete. */
  complete: boolean;
  /** Committed replay recordings of this test and the views each one starts/ends on. */
  recordings?: Array<{ file: string; views: string[] }>;
}

export interface TestViewMap {
  schema: 'route-impact/test-views-1';
  createdAt: string;
  /** Route patterns known when indexing. */
  routes: string[];
  tests: Record<string, TestViews>;
}

export interface BuildMapOptions {
  report: E2EReport;
  /** Route patterns from the app's build (`loadBuild(dir).routes.map(r => r.route)`). */
  routes: string[];
  /** Project root the report's test files are relative to (for file hashes). */
  projectRoot?: string;
  /** e2e replay cache directory (`.e2e/cache`), optional. */
  cacheDir?: string;
  /** Base path the app is served under, stripped from URLs (e.g. `/app`). */
  basePath?: string;
}

const NAVIGATION = /(?:navigated to|loaded|opened a new tab at)\s+(\S+)/;

/** `https://host/shop/cart?x=1#y` or `/shop/cart?x=1` → `/shop/cart`. */
export function urlPath(url: string, basePath = ''): string | undefined {
  let p: string;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
    try {
      const u = new URL(url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined;
      p = u.pathname;
    } catch {
      return undefined;
    }
  } else if (url.startsWith('/')) {
    p = url.split(/[?#]/)[0]!;
  } else {
    return undefined;
  }
  const prefix = basePath.replace(/\/+$/, '');
  if (prefix && (p === prefix || p.startsWith(prefix + '/'))) p = p.slice(prefix.length) || '/';
  p = p.replace(/\/index\.html?$/, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  try {
    return decodeURI(p);
  } catch {
    return p;
  }
}

/** The route pattern a concrete path belongs to; static routes win over dynamic ones. */
export function matchRoute(p: string, routes: string[]): string | undefined {
  if (routes.includes(p)) return p;
  const dynamic = routes.filter((r) => (r.includes('[') || r.includes('/(')) && routeMatches(p, r));
  dynamic.sort((a, b) => (a.match(/\[/g)?.length ?? 0) - (b.match(/\[/g)?.length ?? 0) || b.length - a.length);
  return dynamic[0];
}

export function hashFile(abs: string): string | undefined {
  try {
    return 'sha256:' + createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
  } catch {
    return undefined;
  }
}

/** Builds the test → views map from a finished e2e run's `report.json` (and, optionally, the replay cache). */
export function buildTestViewMap(options: BuildMapOptions): TestViewMap {
  const { routes, basePath = '' } = options;
  const tests: Record<string, TestViews> = {};
  const visit = (t: TestViews, url: string | undefined) => {
    if (!url) return;
    const p = urlPath(url, basePath);
    if (!p) return;
    const route = matchRoute(p, routes);
    if (route) {
      if (!t.views.includes(route)) t.views.push(route);
    } else if (!t.unmatched.includes(p)) t.unmatched.push(p);
  };

  for (const result of options.report.run.results ?? []) {
    if (!result.testId || result.kind === 'setup') continue;
    const t = (tests[result.testId] ??= {
      file: result.file,
      source: result.source ? { file: result.source.file, line: result.source.line } : undefined,
      views: [],
      unmatched: [],
      complete: true,
    });
    // A passing target must not hide a partial recording on another target.
    if (result.status !== 'passed' && result.status !== 'flaky') t.complete = false;
    for (const attempt of result.attempts ?? []) {
      for (const step of attempt.steps ?? []) {
        if (step.api === 'app.open') visit(t, step.label && step.label.length ? step.label : '/');
        visit(t, step.screen?.location);
        for (const ev of step.events ?? []) {
          if (ev.kind !== 'navigation' || !ev.detail) continue;
          visit(t, NAVIGATION.exec(ev.detail)?.[1]);
        }
      }
    }
  }

  if (options.cacheDir && fs.existsSync(options.cacheDir)) {
    for (const name of fs.readdirSync(options.cacheDir)) {
      if (!name.endsWith('.json')) continue;
      let entry: E2ECacheEntry;
      try {
        entry = JSON.parse(fs.readFileSync(path.join(options.cacheDir, name), 'utf8')) as E2ECacheEntry;
      } catch {
        continue;
      }
      const testId = entry.payload?.recordedFor?.testId;
      const t = testId ? tests[testId] : undefined;
      if (!t) continue;
      const rec = { file: path.join(options.cacheDir, name), views: [] as string[] };
      const add = (url?: string) => {
        if (!url) return;
        visit(t, url);
        const p = urlPath(url, basePath);
        const route = p && matchRoute(p, routes);
        if (route && !rec.views.includes(route)) rec.views.push(route);
      };
      add(entry.payload?.startPath);
      add(entry.payload?.endPath);
      for (const a of entry.payload?.actions ?? []) if (a.name === 'navigate') add(a.url);
      (t.recordings ??= []).push(rec);
    }
  }

  if (options.projectRoot) {
    for (const t of Object.values(tests)) t.fileHash = hashFile(path.join(options.projectRoot, t.file));
  }
  for (const t of Object.values(tests)) {
    t.views.sort();
    t.unmatched.sort();
    for (const r of t.recordings ?? []) r.views.sort();
  }
  return {
    schema: 'route-impact/test-views-1',
    createdAt: new Date().toISOString(),
    routes: [...routes].sort(),
    tests,
  };
}
