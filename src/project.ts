// Project mode: `route-impact init` creates a git-ignored `.route-impact/` folder
// in the project and keeps everything there: the settings, saved copies of the
// build ("checkpoints"), the last diff and the e2e test map.
//
//   .route-impact/
//     .gitignore            "*": the folder ignores itself
//     config.json           build command, output folder, default checkpoint
//     checkpoints/<name>/
//       build/              a copy of the build output at that moment
//       hashes.json        normalized file and route hashes for faster comparisons
//       meta.json           when it was saved, from which commit, how many routes
//     diff.json             the last comparison
//     playwright.json       the Playwright test → pages map
//     test-views.json       the e2e test → pages map
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuild } from './adapters/index.ts';
import { normalizeCheckpoint } from './normalize.ts';
import type { BuildModel } from './types.ts';

export const STATE_DIR = '.route-impact';
export const DEFAULT_CHECKPOINT = 'base';

export interface ProjectConfig {
  /** Shell command that builds the app, run in the project root. */
  build?: string;
  /** Build output folder, relative to the project root. */
  output: string;
  /** Framework adapter, when auto-detection should be skipped. */
  framework?: string;
  /** The checkpoint that `diff` and `verify` compare against. */
  default: string;
  /** Record computed styles with every checkpoint (`init --styles`). */
  styles?: boolean;
  /** Command that starts the built app, for the computed-styles check. `{port}` is replaced by a free port. */
  serve?: string;
  /** Address the started app answers at. */
  url?: string;
  /** Addresses to open for dynamic routes: `{ "/blog/[slug]": ["/blog/hello"] }`. */
  pages?: Record<string, string[]>;
  /** Path of the Chrome, Chromium or Edge to use. */
  browser?: string;
}

export interface CheckpointMeta {
  name: string;
  savedAt: string;
  framework: string;
  frameworkVersion?: string;
  routes: number;
  /** Git state when it was saved, if the project is a git repository. */
  commit?: string;
  branch?: string;
  /** True when there were uncommitted changes at that moment. */
  dirty?: boolean;
}

export const statePath = (root: string, ...parts: string[]) => path.join(root, STATE_DIR, ...parts);
export const checkpointBuildDir = (root: string, name: string) => statePath(root, 'checkpoints', name, 'build');
export const checkpointHashesFile = (root: string, name: string) => statePath(root, 'checkpoints', name, 'hashes.json');
export const checkpointStylesFile = (root: string, name: string) =>
  statePath(root, 'checkpoints', name, 'styles.json.gz');

/** The nearest folder at or above `cwd` that has been set up with `init`. */
export function findProjectRoot(cwd: string): string | undefined {
  let dir = path.resolve(cwd);
  for (;;) {
    if (fs.existsSync(statePath(dir, 'config.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

export function readConfig(root: string): ProjectConfig {
  const file = statePath(root, 'config.json');
  let raw: Partial<ProjectConfig>;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<ProjectConfig>;
  } catch (e) {
    throw new Error(`cannot read ${file}: ${(e as Error).message}`);
  }
  if (!raw.output) throw new Error(`${file} has no "output" folder; run route-impact init again`);
  return {
    build: raw.build,
    output: raw.output,
    framework: raw.framework,
    default: raw.default ?? DEFAULT_CHECKPOINT,
    ...(raw.styles ? { styles: true } : {}),
    ...(raw.serve ? { serve: raw.serve } : {}),
    ...(raw.url ? { url: raw.url } : {}),
    ...(raw.pages ? { pages: raw.pages } : {}),
    ...(raw.browser ? { browser: raw.browser } : {}),
  };
}

export function ensureState(root: string): void {
  fs.mkdirSync(statePath(root), { recursive: true });
  // The folder ignores itself, so nothing in it is ever committed and the
  // project's own .gitignore stays untouched.
  fs.writeFileSync(statePath(root, '.gitignore'), '*\n');
}

export function writeConfig(root: string, config: ProjectConfig): void {
  ensureState(root);
  fs.writeFileSync(statePath(root, 'config.json'), JSON.stringify(config, null, 2) + '\n');
}

/** The build command for a project: its `build` script, run with its package manager. */
export function detectBuildCommand(root: string): string | undefined {
  let scripts: Record<string, string> | undefined;
  try {
    scripts = (
      JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as { scripts?: Record<string, string> }
    ).scripts;
  } catch {
    return undefined;
  }
  if (!scripts?.['build']) return undefined;
  const has = (file: string) => fs.existsSync(path.join(root, file));
  const pm = has('pnpm-lock.yaml')
    ? 'pnpm'
    : has('yarn.lock')
      ? 'yarn'
      : has('bun.lock') || has('bun.lockb')
        ? 'bun'
        : 'npm';
  return `${pm} run build`;
}

/** Runs the build command in the project root. Its output goes to stderr, so stdout stays ours. */
export function runBuild(root: string, command: string): void {
  process.stderr.write(`route-impact: building (${command})\n`);
  const res = spawnSync(command, { cwd: root, shell: true, stdio: ['ignore', 2, 2] });
  if (res.status !== 0)
    throw new Error(
      `the build command failed (${command}); fix the build, or pass --no-build to use the output that is already there`,
    );
}

// Where frameworks and static site builders put their output, most specific first.
const OUTPUT_FOLDERS = ['.next', '.svelte-kit/output', '.output', 'build', 'dist', 'out', '_site'];

/**
 * Finds the build output of a project and returns it relative to the root.
 * Only the usual output folders are tried: the project folder itself is never
 * picked, because any folder with an .html file in it looks like a static site.
 */
export function detectOutput(root: string, framework?: string): { output: string; framework: string } {
  const model = detectBuild(root, framework);
  return { output: path.relative(root, model.root), framework: model.framework };
}

/** Keep the parsed build for callers that also need to compare or save it. */
export function detectBuild(root: string, framework?: string): BuildModel {
  let html: BuildModel | undefined;
  for (const folder of OUTPUT_FOLDERS) {
    const dir = path.join(root, folder);
    if (!fs.existsSync(dir)) continue;
    try {
      const model = loadBuild(dir, framework);
      if (model.framework !== 'static-html') return model;
      html ??= model;
    } catch {
      // Not a build we can read: try the next folder.
    }
  }
  if (html) return html;
  throw new Error(`none of ${OUTPUT_FOLDERS.join(', ')} holds a build`);
}

function git(root: string, args: string[]): string | undefined {
  const res = spawnSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return res.status === 0 ? res.stdout.trim() : undefined;
}

function gitState(root: string): Pick<CheckpointMeta, 'commit' | 'branch' | 'dirty'> {
  const commit = git(root, ['rev-parse', 'HEAD']);
  if (!commit) return {};
  const branch = git(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const status = git(root, ['status', '--porcelain']);
  return {
    commit,
    branch: branch && branch !== 'HEAD' ? branch : undefined,
    dirty: status === undefined ? undefined : status.length > 0,
  };
}

/** Copies a folder, leaving out the named top-level entries. Links are copied as links. */
export function copyTree(from: string, to: string, skipTopLevel: Set<string> = new Set()): void {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (skipTopLevel.has(entry.name)) continue;
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isSymbolicLink()) fs.symlinkSync(fs.readlinkSync(src), dst);
    else if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

export function assertCheckpointName(name: string): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)) {
    throw new Error(`"${name}" is not a usable checkpoint name; use letters, digits, dots, dashes or underscores`);
  }
}

/** Copies the current build output into `.route-impact/checkpoints/<name>`, replacing an older one. */
export function saveCheckpoint(root: string, config: ProjectConfig, name: string): CheckpointMeta {
  return writeCheckpoint(root, config, name);
}

function writeCheckpoint(root: string, config: ProjectConfig, name: string, detected?: BuildModel): CheckpointMeta {
  assertCheckpointName(name);
  const source = path.resolve(root, config.output);
  const relative = path.relative(root, source);
  if (
    relative === '..' ||
    relative.startsWith('..' + path.sep) ||
    path.isAbsolute(relative) ||
    relative.split(path.sep)[0] === STATE_DIR
  )
    throw new Error('choose a build folder inside the project, outside ' + STATE_DIR);
  if (!fs.existsSync(source)) throw new Error(`there is no build in ${config.output}; build the app first`);
  // Loading it first makes sure we never save something that is not a readable build.
  const model = detected ?? loadBuild(source, config.framework);
  const dir = statePath(root, 'checkpoints', name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // Bundler caches are large and not part of what ships. When the build is the
  // project folder itself (a plain HTML site), leave out what is clearly not the site.
  const skip = new Set(relative === '' ? [STATE_DIR, 'node_modules', '.git'] : []);
  if (model.framework === 'next') skip.add('cache');
  copyTree(source, path.join(dir, 'build'), skip);
  const savedRoot = path.join(dir, 'build', path.relative(source, model.root));
  normalizeCheckpoint({ ...model, root: savedRoot }, checkpointHashesFile(root, name), 'save');
  const meta: CheckpointMeta = {
    name,
    savedAt: new Date().toISOString(),
    framework: model.framework,
    frameworkVersion: model.frameworkVersion,
    routes: model.routes.length,
    ...gitState(root),
  };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
  return meta;
}

export function readCheckpoint(root: string, name: string): CheckpointMeta | undefined {
  try {
    return JSON.parse(fs.readFileSync(statePath(root, 'checkpoints', name, 'meta.json'), 'utf8')) as CheckpointMeta;
  } catch {
    return undefined;
  }
}

/** All saved checkpoints, oldest first. */
export function listCheckpoints(root: string): CheckpointMeta[] {
  const dir = statePath(root, 'checkpoints');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .map((name) => readCheckpoint(root, name))
    .filter((meta): meta is CheckpointMeta => meta !== undefined)
    .sort((a, b) => a.savedAt.localeCompare(b.savedAt));
}

export function removeCheckpoint(root: string, name: string): boolean {
  assertCheckpointName(name);
  const dir = statePath(root, 'checkpoints', name);
  if (!fs.existsSync(dir)) return false;
  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

/** Things worth telling the user before comparing against a checkpoint. */
export function checkpointWarnings(root: string, meta: CheckpointMeta): string[] {
  const warnings: string[] = [];
  if (meta.commit) {
    const head = git(root, ['rev-parse', 'HEAD']);
    if (head) {
      const inHistory =
        spawnSync('git', ['merge-base', '--is-ancestor', meta.commit, 'HEAD'], { cwd: root, stdio: 'ignore' })
          .status === 0;
      if (!inHistory) {
        warnings.push(
          `checkpoint "${meta.name}" was saved from commit ${meta.commit.slice(0, 7)}, which is not in the history of what you have checked out. ` +
            `The comparison will include other people's changes. Save a fresh one from your main branch: route-impact save ${meta.name}`,
        );
      }
    }
  }
  if (meta.dirty) warnings.push(`checkpoint "${meta.name}" was saved with uncommitted changes in the working tree.`);
  return warnings;
}

export interface InitOptions {
  build?: string;
  output?: string;
  framework?: string;
  /** Use the build output that is already there instead of building. */
  noBuild?: boolean;
  /** Settings for the computed-styles check, kept in the config. */
  styles?: boolean;
  serve?: string;
  url?: string;
  browser?: string;
}

/** Sets a project up: writes the settings and saves the first checkpoint. */
export function initProject(
  root: string,
  options: InitOptions = {},
): { config: ProjectConfig; checkpoint: CheckpointMeta } {
  const build = options.build ?? detectBuildCommand(root);
  if (!options.noBuild) {
    if (!build)
      throw new Error(
        'no "build" script found in package.json; pass --build "<command>", or build yourself and pass --no-build',
      );
    runBuild(root, build);
  }
  let output = options.output;
  const framework = options.framework;
  let detected: BuildModel | undefined;
  if (!output) {
    try {
      detected = detectBuild(root, framework);
      output = path.relative(root, detected.root);
    } catch (e) {
      throw new Error(`could not find the build output (${(e as Error).message}); pass --output <folder>`);
    }
  } else if (!fs.existsSync(path.join(root, output))) {
    throw new Error(`there is no build in ${output}; build the app first`);
  }
  const config: ProjectConfig = {
    build,
    output,
    framework,
    default: DEFAULT_CHECKPOINT,
    ...(options.styles ? { styles: true } : {}),
    ...(options.serve ? { serve: options.serve } : {}),
    ...(options.url ? { url: options.url } : {}),
    ...(options.browser ? { browser: options.browser } : {}),
  };
  writeConfig(root, config);
  const checkpoint = writeCheckpoint(root, config, config.default, detected);
  return { config, checkpoint };
}
