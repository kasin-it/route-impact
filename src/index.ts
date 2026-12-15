import { loadBuild } from './adapters/index.ts';
import { diffBuilds, type DiffOptions } from './diff.ts';
import { withStyles, type StyleSet } from './styles/index.ts';
import type { DiffResult } from './types.ts';
import { verifyDiff, type VerifyOptions, type VerifyResult } from './verify.ts';

export * from './types.ts';
export {
  compareGitBase,
  doctor,
  type GitComparison,
  type ProjectComparison,
  type DoctorResult,
} from './compare-project.ts';
export { explainDiff, type Explanation } from './explain.ts';
export { adapters, detectAdapter, findAdapter, loadBuild, type Adapter } from './adapters/index.ts';
export { diffBuilds, type DiffOptions } from './diff.ts';
export { normalizeBuild, moduleRegions } from './normalize.ts';
export { verifyDiff, routeMatches, type VerifyOptions, type VerifyResult } from './verify.ts';
export { formatMarkdown, formatText } from './report.ts';
export {
  checkpointBuildDir,
  checkpointWarnings,
  findProjectRoot,
  initProject,
  listCheckpoints,
  readCheckpoint,
  readConfig,
  removeCheckpoint,
  saveCheckpoint,
  type CheckpointMeta,
  type InitOptions,
  type ProjectConfig,
} from './project.ts';

export interface CompareOptions extends DiffOptions {
  /** Force a framework adapter instead of auto-detecting it. */
  framework?: string;
  /** Optional snapshots captured with captureBuild or captureStyles. */
  styleSets?: { base: StyleSet; head: StyleSet };
}

/** Loads two build directories and diffs them. */
export function compareBuilds(baseDir: string, headDir: string, options: CompareOptions = {}): DiffResult {
  const base = loadBuild(baseDir, options.framework);
  const head = loadBuild(headDir, options.framework ?? base.framework);
  const diff = diffBuilds(base, head, {
    baseLabel: options.baseLabel ?? baseDir,
    headLabel: options.headLabel ?? headDir,
    strictCss: options.strictCss,
  });
  return options.styleSets ? withStyles(diff, options.styleSets.base, options.styleSets.head) : diff;
}

/** Diffs two builds and checks that only the expected routes changed. */
export function verifyBuilds(
  baseDir: string,
  headDir: string,
  options: VerifyOptions & CompareOptions,
): { diff: DiffResult; verify: VerifyResult } {
  const diff = compareBuilds(baseDir, headDir, options);
  return { diff, verify: verifyDiff(diff, options) };
}

// The computed-styles check (opens the built app in a browser; opt-in).
export {
  captureBuild,
  captureStyles,
  compareSnapshots,
  compareStyleSets,
  describePage,
  findBrowser,
  loadStyleSet,
  pagesToVisit,
  saveStyleSet,
  styleHashes,
  withStyles,
  type CaptureOptions,
  type PageStyleDiff,
  type ServeOptions,
  type StyleChange,
  type StyleSet,
  type StyleSnapshot,
  type StylesResult,
} from './styles/index.ts';
