import { loadBuild } from './adapters/index.ts';
import { diffBuilds, type DiffOptions } from './diff.ts';
import type { DiffResult } from './types.ts';
import { verifyDiff, type VerifyOptions, type VerifyResult } from './verify.ts';

export * from './types.ts';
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
}

/** Loads two build directories and diffs them. */
export function compareBuilds(baseDir: string, headDir: string, options: CompareOptions = {}): DiffResult {
  const base = loadBuild(baseDir, options.framework);
  const head = loadBuild(headDir, options.framework ?? base.framework);
  return diffBuilds(base, head, { baseLabel: options.baseLabel ?? baseDir, headLabel: options.headLabel ?? headDir });
}

/** Diffs two builds and checks that only the expected routes changed. */
export function verifyBuilds(baseDir: string, headDir: string, options: VerifyOptions & CompareOptions): { diff: DiffResult; verify: VerifyResult } {
  const diff = compareBuilds(baseDir, headDir, options);
  return { diff, verify: verifyDiff(diff, options) };
}
