import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadBuild } from './adapters/index.ts';
import { comparePair } from './compare-pair.ts';
import { copyTree, detectBuildCommand, detectBuild, runBuild, STATE_DIR } from './project.ts';
import { captureBuild, capturePair, withStyles, type CaptureOptions, type ServeOptions } from './styles/index.ts';
import type { BuildModel, DiffResult } from './types.ts';

export interface ProjectComparison {
  build?: string;
  output?: string;
  framework?: string;
  strictCss?: boolean;
  /** Only supplied when the caller wants to start the app and browser. */
  capture?: CaptureOptions & ServeOptions;
}

function build(root: string, options: ProjectComparison, temp: string): BuildModel {
  if (
    options.output &&
    (path.isAbsolute(options.output) || path.normalize(options.output).split(path.sep)[0] === '..')
  ) {
    throw new Error('--output must be a folder inside the project');
  }
  const command = options.build ?? detectBuildCommand(root);
  if (!command) throw new Error('no build script found. Pass --build "<command>"');
  runBuild(root, command);
  const detected = options.output === undefined ? detectBuild(root, options.framework) : undefined;
  const output = options.output ?? path.relative(root, detected!.root);
  let dir = path.resolve(root, output);
  if (dir === path.resolve(root)) {
    // Plain HTML projects can serve the repository itself. Compare just the site
    // on both sides, excluding Git internals and results from previous runs.
    dir = fs.mkdtempSync(path.join(temp, 'site-'));
    copyTree(root, dir, new Set([STATE_DIR, '.git', 'node_modules']));
  }
  const model = detected ?? loadBuild(dir, options.framework);
  if (!model.routes.length) throw new Error(`no routes found in ${output}. Check the framework and build output`);
  return model;
}

function git(cwd: string, args: string[]): string {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(res.error?.message ?? res.stderr.trim() ?? 'Git command failed');
  return res.stdout.trim();
}

/** Install only in the detached checkout. A workspace lockfile may be above the app. */
function installBase(root: string, checkout: string, install?: string): void {
  if (install === 'none') return;
  let cwd = root;
  if (!install) {
    for (let dir = root; ; dir = path.dirname(dir)) {
      const has = (name: string) => fs.existsSync(path.join(dir, name));
      if (has('pnpm-lock.yaml')) install = 'pnpm install --frozen-lockfile';
      else if (has('yarn.lock')) install = 'yarn install --frozen-lockfile';
      else if (has('bun.lock') || has('bun.lockb')) install = 'bun install --frozen-lockfile';
      else if (has('package-lock.json') || has('npm-shrinkwrap.json')) install = 'npm ci';
      if (install) {
        cwd = dir;
        break;
      }
      if (dir === checkout || path.dirname(dir) === dir) break;
    }
    if (!install) {
      const pkg = path.join(root, 'package.json');
      if (!fs.existsSync(pkg)) return;
      const manifest = JSON.parse(fs.readFileSync(pkg, 'utf8'));
      if (!manifest.dependencies && !manifest.devDependencies && !manifest.optionalDependencies) return;
      install = 'npm install';
    }
  }
  process.stderr.write(`route-impact: installing baseline dependencies (${install})\n`);
  const result = spawnSync(install, { cwd, shell: true, stdio: ['ignore', 2, 2] });
  if (result.status !== 0) throw new Error('baseline install failed. Check the lockfile or pass --install "<command>"');
}

export interface GitComparison extends ProjectComparison {
  /** Custom install command in the baseline project, or "none" to skip. */
  install?: string;
}

/** Build a local Git revision without switching branches or replacing a saved checkpoint. */
export async function compareGitBase(root: string, ref: string, options: GitComparison = {}): Promise<DiffResult> {
  const repo = git(root, ['rev-parse', '--show-toplevel']);
  const prefix = path.relative(repo, fs.realpathSync(root));
  let commit: string;
  try {
    commit = git(root, ['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`]);
  } catch {
    throw new Error(`cannot resolve Git base "${ref}". Fetch the revision first or use a local branch or commit`);
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-base-'));
  const checkout = path.join(temp, 'checkout');
  let added = false;
  try {
    process.stderr.write(`route-impact: building Git base ${ref} (${commit.slice(0, 12)})\n`);
    git(repo, ['worktree', 'add', '--detach', checkout, commit]);
    added = true;
    const baseRoot = path.join(checkout, prefix);
    if (!fs.existsSync(baseRoot)) throw new Error(`project ${prefix} does not exist at ${ref}`);
    installBase(baseRoot, checkout, options.install);
    const base = build(baseRoot, options, temp);
    const head = build(root, { ...options, framework: base.framework }, temp);
    const diff = await comparePair(base, head, {
      baseLabel: `${ref}@${commit}`,
      headLabel: 'working tree',
      strictCss: options.strictCss,
    });
    if (!options.capture) return diff;
    const styles = await capturePair(base, head, options.capture, baseRoot, root);
    return withStyles(diff, styles.base, styles.head);
  } finally {
    if (added) git(repo, ['worktree', 'remove', '--force', checkout]);
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

export interface DoctorResult {
  stable: boolean;
  unstable: string[];
  indeterminate: string[];
  uncheckedStyles: string[];
  advice: string[];
}

/** Compare two builds of the current source, preserving all named checkpoints. */
export async function doctor(
  root: string,
  options: ProjectComparison = {},
): Promise<{ diff: DiffResult; doctor: DoctorResult }> {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-doctor-'));
  try {
    const first = build(root, options, temp);
    // Keep the first build before the second build replaces it or a preview server updates it.
    const snapshot = path.join(temp, 'build');
    copyTree(first.root, snapshot, first.framework === 'next' ? new Set(['cache']) : undefined);
    const styles = options.capture && (await captureBuild(first, root, options.capture));
    const second = build(root, { ...options, framework: first.framework }, temp);
    let diff = await comparePair({ ...first, root: snapshot }, second, {
      baseLabel: 'first build',
      headLabel: 'second build',
      strictCss: options.strictCss,
    });
    if (styles) diff = withStyles(diff, styles, await captureBuild(second, root, options.capture));
    const s = diff.summary;
    const unstable = [...new Set([...s.changed, ...s.added, ...s.removed, ...(diff.styles?.different ?? [])])].sort();
    const uncheckedStyles = diff.styles?.unknown ?? [];
    const advice: string[] = [];
    if (diff.routes.some((r) => r.changes.some((a) => a.role === 'prerender'))) {
      advice.push('Check prerendered pages for timestamps, random ordering and changing data.');
    }
    if (s.indeterminate.length) advice.push('Inspect shared bundles and enable source maps to improve attribution.');
    if (diff.unattributed.length)
      advice.push('Review the changing files outside the route graph before enabling a CI gate.');
    if (diff.styles?.different.length)
      advice.push('Check for live data, animations or randomized content across page loads.');
    if (uncheckedStyles.length) advice.push('Review failed pages and provide sample addresses for dynamic routes.');
    if (unstable.length && !advice.length)
      advice.push('Check generated IDs, timestamps, build environment and the files listed for each route.');
    const stable = !unstable.length && !s.indeterminate.length && !diff.unattributed.length && !uncheckedStyles.length;
    return { diff, doctor: { stable, unstable, indeterminate: s.indeterminate, uncheckedStyles, advice } };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
