import fs from 'node:fs';
import path from 'node:path';
import { loadBuild } from '../adapters/index.ts';
import { ensureState, statePath } from '../project.ts';
import type { DiffResult } from '../types.ts';
import { buildTestViewMap, type TestViewMap } from './map.ts';
import { selectTests } from './select.ts';
import type { E2EReport, FinishedRunLike, ReporterLike, TestFilter } from './types.ts';

export * from './types.ts';
export {
  buildTestViewMap,
  matchRoute,
  urlPath,
  type TestViewMap,
  type TestViews,
  type BuildMapOptions,
} from './map.ts';
export { selectTests, selectionArgs, type Selection, type SelectOptions, type SelectCandidate } from './select.ts';

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

export interface RouteImpactFilterOptions {
  /** Path to the route diff JSON (`route-impact diff --format json --out ...`), relative to the project root. */
  diff: string;
  /** Path to the test→view map written by `routeIndexReporter` or `route-impact e2e index`. */
  map: string;
  /** Filter name in e2e's report. Default `route-impact`. */
  name?: string;
  /** Changed build files that belong to no route: run every test (default) or ignore them. */
  unattributed?: 'run-all' | 'ignore';
  /** Changed files (repo-relative) matching these run every test. Default: lockfiles and `e2e.config.*`. */
  runAllOn?: RegExp[];
}

/**
 * An e2e `TestFilter` that leaves out tests whose every visited view has
 * identical build output. Use it in `e2e.config.ts`:
 *
 * ```ts
 * import { routeImpactFilter } from 'route-impact/e2e';
 * export default { filters: [routeImpactFilter({ diff: '.route-impact/diff.json', map: '.route-impact/test-views.json' })] };
 * ```
 *
 * e2e runs filters only with `--changed-since <ref>`. Construction has no side
 * effects; everything is read inside `filter`. Any problem keeps every test.
 */
export function routeImpactFilter(options: RouteImpactFilterOptions): TestFilter {
  return {
    name: options.name ?? 'route-impact',
    filter(tests, context) {
      const root = context.projectRoot;
      const diff = readJson<DiffResult>(path.resolve(root, options.diff));
      const map = readJson<TestViewMap>(path.resolve(root, options.map));
      // `changes.files` are relative to the git root; test files are relative to the project root.
      const toProject = (f: string) =>
        path.relative(root, path.join(context.changes.root, f)).split(path.sep).join('/');
      const sel = selectTests({
        diff,
        map,
        candidates: tests.map((t) => ({
          id: t.id,
          file: t.file,
          tags: t.tags,
          setupFile: t.setupFile,
          setupFiles: t.setupFiles,
        })),
        changedFiles: context.changes.files.map(toProject),
        projectRoot: root,
        configFile: context.configFile ? toProject(context.configFile) : undefined,
        unattributed: options.unattributed,
        runAllOn: options.runAllOn,
      });
      for (const r of sel.rerecord) {
        context.log(
          `route-impact: ${r.file}${r.line ? `:${r.line}` : ''} has replay recordings on changed views; re-record them locally (npx e2e run ${r.file}${r.line ? `:${r.line}` : ''}) before running with --strict-cache`,
        );
      }
      return { exclude: sel.exclude, relevance: sel.relevance, note: sel.note };
    },
  };
}

export interface RouteIndexReporterOptions {
  /** The app's build directory (any framework route-impact supports), to know the route patterns. */
  build: string;
  /** Where to write the map, relative to the project root. Default `.route-impact/test-views.json`. */
  out?: string;
  /** e2e replay cache dir, relative to the project root. Default `.e2e/cache` when it exists. */
  cacheDir?: string;
  basePath?: string;
}

/**
 * An e2e reporter that writes the test→view map at the end of a run. Add it to
 * a full run (nightly or on main) and keep the file for PR runs.
 */
export function routeIndexReporter(options: RouteIndexReporterOptions): ReporterLike {
  return {
    name: 'route-impact-index',
    async onRunFinished(run: FinishedRunLike) {
      const root = run.projectRoot;
      const routes = loadBuild(path.resolve(root, options.build)).routes.map((r) => r.route);
      const cacheDir = path.resolve(root, options.cacheDir ?? '.e2e/cache');
      const map = buildTestViewMap({
        report: run.report as E2EReport,
        routes,
        projectRoot: root,
        cacheDir,
        basePath: options.basePath,
      });
      const out = path.resolve(root, options.out ?? '.route-impact/test-views.json');
      if (out.startsWith(statePath(root) + path.sep)) ensureState(root);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(map, null, 2) + '\n');
      const tests = Object.values(map.tests);
      const unmapped = tests.filter((t) => t.views.length === 0 || !t.complete).length;
      return [
        {
          label: 'route-impact',
          text: `${tests.length} tests indexed to ${map.routes.length} routes (${unmapped} without a complete mapping) → ${path.relative(root, out)}`,
        },
      ];
    },
  };
}
