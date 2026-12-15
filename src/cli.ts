#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { adapters, loadBuild } from './adapters/index.ts';
import { buildTestViewMap, type TestViewMap } from './e2e/map.ts';
import { listCandidates, selectTests, selectionArgs } from './e2e/select.ts';
import type { E2EListPair, E2EReport } from './e2e/types.ts';
import { diffBuilds, diffNormalizedBuilds } from './diff.ts';
import { normalizeBuild, normalizeCheckpoint } from './normalize.ts';
import { compareGitBase, doctor, explainDiff } from './index.ts';
import {
  checkpointBuildDir,
  checkpointHashesFile,
  checkpointWarnings,
  ensureState,
  findProjectRoot,
  initProject,
  listCheckpoints,
  readCheckpoint,
  readConfig,
  removeCheckpoint,
  runBuild,
  saveCheckpoint,
  statePath,
  checkpointStylesFile,
  writeConfig,
  STATE_DIR,
  type CheckpointMeta,
  type ProjectConfig,
} from './project.ts';
import { cmdPlaywright } from './playwright/cli.ts';
import { formatMarkdown, formatText } from './report.ts';
import {
  captureBuild,
  loadStyleSet,
  saveStyleSet,
  staticRoot,
  withStyles,
  type CaptureOptions,
  type ServeOptions,
  type StyleSet,
} from './styles/index.ts';
import type { BuildModel, DiffResult } from './types.ts';
import { verifyDiff } from './verify.ts';

const HELP = `route-impact — which routes did a change actually affect?

Without a checkpoint (run in the app directory):
  route-impact doctor [--styles]           Build twice and report unstable or unresolved routes
  route-impact diff --base main            Compare a local Git revision with your working tree
  route-impact verify --base main --expect /checkout

In a project (after init, everything is kept in the git-ignored ${STATE_DIR}/ folder):
  route-impact init [--build <command>] [--output <folder>] [--no-build] [--styles]
                                          Set up, build, and save the first checkpoint ("base")
  route-impact verify --expect <route>    Build, then check against the default checkpoint
  route-impact diff                       Build, then list what changed since the default checkpoint
  route-impact save [name]                Build and save a checkpoint (default: replace "base")
  route-impact checkpoints                List saved checkpoints
  route-impact remove <name>              Delete a checkpoint

With two build folders (no setup needed):
  route-impact diff <base-build> <head-build> [options]
  route-impact verify <base-build> <head-build> --expect <route> [--expect <route> ...] [options]
  route-impact routes [build] [--json]
  route-impact e2e index --report <report.json> --build <build> [--cache .e2e/cache] [--out file]
  route-impact e2e select [--diff file] [--map file] [--list <e2e-list.json>] [--format text|json|args]
  route-impact e2e run [--diff file] [--map file] [-- <extra e2e run flags>]
  Uses the installed e2e runner for discovery. Missing diff or map keeps every test.

Playwright (import test from route-impact/playwright, pass Playwright flags after --):
  route-impact playwright index --build <dir> [--framework <name>] [--base-path /app] [--out file]
  route-impact playwright select [--diff file] [--map file] [--changed-files file] [--format text|json]
  route-impact playwright run [--diff file] [--map file] [--changed-files file]
  index runs the suite. select previews decisions. run executes selected tests.
  Defaults: .route-impact/playwright.json and .route-impact/diff.json.
  Playwright failures return its exit code.

A build is the framework's output directory (.next, .svelte-kit/output, build,
dist, .output, dist/<app>) or the project root containing it.

Project options:
  --base <git-ref>        Build this local revision in a temporary Git worktree
  --install <command>     Baseline install command (default: detect from lockfile, "none" skips)
  --build <command>       Build command for init, doctor or both sides of --base
  --output <folder>       Build folder relative to the project for init, doctor or --base
  --from <checkpoint>     Compare against this checkpoint instead of the default one
  --to <checkpoint>       Compare up to this checkpoint instead of the current build
  --no-build              Use the build output that is already there
  --default               With save: make this checkpoint the default

Options:
  --framework <name>      Skip auto-detection (${adapters.map((a) => a.name).join(', ')})
  --format <fmt>          text (default), json or markdown
  --out <file>            Also write the JSON result, including structured explanations
  --show-unchanged        List unchanged routes too
  --strict-css            Count a changed stylesheet for every route that loads it, even
                          when the route does not use the rules that changed
  --no-color              Plain output

Computed styles (opens the built app in Chrome, Chromium or Edge):
  --styles                Also compare computed styles on static pages and sampled dynamic pages
  --styles-only           Verify rendered styles, falling back to files for unchecked routes
  --no-styles             With save: skip recording styles even after init --styles
  --serve <command>       Command that starts the built app ({port} is replaced by a free port).
                          Not needed for static sites and the usual framework setups
  --url <address>         Address the started app answers at, when the command picks its own
  --browser <path>        The browser to use (default: found automatically, or CHROME_PATH)
  init and save take --styles too: it records the styles with the checkpoint.

verify:
  --expect <routes>       Routes allowed to change: one, or several separated by commas.
                          Repeatable. Globs: /shop/*, /docs/**
  --allow-indeterminate   Don't fail on routes that can't be ruled out
  --require-change        Fail if an expected route did not change
  --fail-on-unattributed  Fail on changed files that belong to no route

routes --json includes each route's normalized file hash.
JSON diffs include baseHash and headHash per route, plus baseStyleHash and headStyleHash
when computed styles were captured successfully. A missing side has no hash.
JSON reports group sources and affected routes in explanations. Verify adds verify.unexpected.
Doctor reports doctor.stable, doctor.unstable, doctor.indeterminate and doctor.advice.

Exit codes: 0 ok, 1 verification failed or doctor found issues, 2 usage or input error.
`;

function fail(message: string): never {
  process.stderr.write(`route-impact: ${message}\n`);
  process.exit(2);
}

function writeOut(file: string | undefined, data: unknown): void {
  if (!file) return;
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function readJsonFile<T>(file: string | undefined, what: string): T {
  if (!file) fail(`missing --${what}`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch (e) {
    fail(`cannot read ${what} ${file}: ${(e as Error).message}`);
  }
}

function useColor(noColor: boolean | undefined): boolean {
  return !noColor && !process.env['NO_COLOR'] && process.stdout.isTTY === true;
}

type StyleFlags = CaptureOptions & ServeOptions;

function progress(done: number, total: number): void {
  if (done === 1)
    process.stderr.write(`route-impact: reading computed styles of ${total} page${total === 1 ? '' : 's'}\n`);
}

/** The computed styles saved with a checkpoint. A static site can still be read from its saved build. */
async function checkpointStyles(root: string, model: BuildModel, name: string, flags: StyleFlags): Promise<StyleSet> {
  const file = checkpointStylesFile(root, name);
  const saved = loadStyleSet(file);
  if (saved) return saved;
  if (!staticRoot(model)) {
    fail(
      `checkpoint "${name}" has no computed styles. They are read from the running app when a checkpoint is saved: check out the commit it stands for and run route-impact save ${name} --styles`,
    );
  }
  const set = await captureBuild(model, undefined, { ...flags, serve: undefined, url: undefined });
  saveStyleSet(file, set);
  return set;
}

/** Reads the computed styles of the project's current build and keeps them with a checkpoint. */
async function recordStyles(root: string, config: ProjectConfig, name: string, flags: StyleFlags): Promise<StyleSet> {
  const set = await captureBuild(loadBuild(path.join(root, config.output), config.framework), root, flags);
  saveStyleSet(checkpointStylesFile(root, name), set);
  return set;
}

function styleFlags(values: { serve?: string; url?: string; browser?: string }, config?: ProjectConfig): StyleFlags {
  return {
    serve: values.serve ?? config?.serve,
    url: values.url ?? config?.url,
    browser: values.browser ?? config?.browser,
    pages: config?.pages,
    onProgress: progress,
  };
}

function summarizeStyles(set: StyleSet): string {
  const pages = Object.values(set.pages);
  const failed = pages.filter((p) => !p.snapshot).length;
  return `${pages.length - failed} page${pages.length - failed === 1 ? '' : 's'}${failed ? `, ${failed} could not be read` : ''}`;
}

async function cmdDiff(argv: string[], verify: boolean, diagnose = false): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      base: { type: 'string' },
      install: { type: 'string' },
      build: { type: 'string' },
      output: { type: 'string' },
      framework: { type: 'string' },
      format: { type: 'string', default: 'text' },
      out: { type: 'string' },
      'show-unchanged': { type: 'boolean' },
      'no-color': { type: 'boolean' },
      'strict-css': { type: 'boolean' },
      styles: { type: 'boolean' },
      'styles-only': { type: 'boolean' },
      serve: { type: 'string' },
      url: { type: 'string' },
      browser: { type: 'string' },
      expect: { type: 'string', multiple: true },
      'allow-indeterminate': { type: 'boolean' },
      'require-change': { type: 'boolean' },
      'fail-on-unattributed': { type: 'boolean' },
      from: { type: 'string' },
      to: { type: 'string' },
      'no-build': { type: 'boolean' },
    },
  });
  const what = diagnose ? 'doctor' : verify ? 'verify' : 'diff';
  if (!['text', 'json', 'markdown'].includes(values.format!)) fail('use --format text, json or markdown');
  if (values.base !== undefined && !values.base.trim()) fail('--base needs a Git revision');
  if (diagnose && (values.base || values['styles-only'] || values.expect))
    fail('doctor compares two current builds. Use --styles to include computed styles');
  if ((diagnose || values.base) && (positionals.length || values.from || values.to || values['no-build'])) {
    fail('doctor and --base build both versions and cannot be combined with folders, --from, --to or --no-build');
  }
  if (!values.base && values.install !== undefined) fail('--install needs --base');
  if (!diagnose && !values.base && (values.build || values.output)) fail('--build and --output need --base or doctor');
  // `--expect /checkout,/cart` is the same as `--expect /checkout --expect /cart`.
  const expect = (values.expect ?? [])
    .flatMap((value) => value.split(','))
    .map((route) => route.trim())
    .filter(Boolean);
  if (positionals.length === 1 || positionals.length > 2) {
    const hint = values.expect?.length
      ? ' To expect several routes, separate them with commas (--expect /checkout,/cart) or repeat --expect.'
      : '';
    fail(`${what} takes two build folders, or none inside a project set up with route-impact init.${hint}`);
  }
  if (verify && !expect.length) fail('verify needs at least one --expect <route>');
  const wantStyles = values.styles || values['styles-only'];
  let diff: DiffResult;
  let styles: { base: StyleSet; head: StyleSet } | undefined;
  let stateRoot: string | undefined;
  let diagnosis: Awaited<ReturnType<typeof doctor>>['doctor'] | undefined;
  if (diagnose || values.base) {
    const root = findProjectRoot(process.cwd()) ?? process.cwd();
    const config = fs.existsSync(statePath(root, 'config.json')) ? readConfig(root) : undefined;
    const options = {
      build: values.build ?? config?.build,
      output: values.output ?? config?.output,
      framework: values.framework ?? config?.framework,
      strictCss: values['strict-css'],
      capture: wantStyles ? styleFlags(values, config) : undefined,
    };
    if (diagnose) {
      const report = await doctor(root, options);
      diff = report.diff;
      diagnosis = report.doctor;
    } else {
      diff = await compareGitBase(root, values.base!, { ...options, install: values.install });
      ensureState(root);
      stateRoot = root;
    }
  } else if (positionals.length === 2) {
    if (values.from || values.to) fail('--from and --to name checkpoints; they cannot be combined with build folders');
    const base = loadBuild(positionals[0]!, values.framework);
    const head = loadBuild(positionals[1]!, values.framework ?? base.framework);
    diff = diffBuilds(base, head, {
      baseLabel: positionals[0],
      headLabel: positionals[1],
      strictCss: values['strict-css'],
    });
    if (wantStyles) {
      const flags = styleFlags(values);
      styles = {
        base: await captureBuild(base, undefined, flags),
        head: await captureBuild(head, undefined, flags),
      };
    }
  } else {
    // Project mode: a saved checkpoint against the current build (or another checkpoint).
    const { root, config } = project();
    stateRoot = root;
    const from = checkpoint(root, values.from ?? config.default);
    for (const w of checkpointWarnings(root, from)) process.stderr.write(`route-impact: warning: ${w}\n`);
    let head: string;
    let headLabel: string;
    if (values.to) {
      head = checkpointBuildDir(root, checkpoint(root, values.to).name);
      headLabel = `checkpoint "${values.to}"`;
    } else {
      if (!values['no-build']) {
        if (!config.build)
          fail(`no build command is set in ${STATE_DIR}/config.json; build yourself and pass --no-build`);
        runBuild(root, config.build);
      }
      head = path.join(root, config.output);
      headLabel = `${config.output} (current build)`;
    }
    const framework = values.framework ?? config.framework;
    const baseModel = loadBuild(checkpointBuildDir(root, from.name), framework);
    const headModel = loadBuild(head, framework ?? baseModel.framework);
    const before = normalizeCheckpoint(baseModel, checkpointHashesFile(root, from.name));
    const after = values.to
      ? normalizeCheckpoint(headModel, checkpointHashesFile(root, values.to))
      : normalizeBuild(headModel);
    diff = diffNormalizedBuilds(before, after, {
      baseLabel: `checkpoint "${from.name}"${describe(from)}`,
      headLabel,
      strictCss: values['strict-css'],
    });
    if (wantStyles) {
      const flags = styleFlags(values, config);
      const base = await checkpointStyles(root, baseModel, from.name, flags);
      styles = {
        base,
        head: values.to
          ? await checkpointStyles(root, headModel, values.to, flags)
          : await captureBuild(headModel, root, flags),
      };
    }
  }
  if (styles) diff = withStyles(diff, styles.base, styles.head);
  const result = verify
    ? verifyDiff(diff, {
        expect,
        allowIndeterminate: values['allow-indeterminate'],
        requireChange: values['require-change'],
        failOnUnattributed: values['fail-on-unattributed'],
        styles: values['styles-only'] ? 'only' : wantStyles ? 'also' : undefined,
      })
    : undefined;
  const report = {
    ...diff,
    explanations: explainDiff(diff, result),
    ...(diagnosis && { doctor: diagnosis }),
    ...(result && {
      verify: {
        ...result,
        unexpected: result.unexpected.map((r) => r.route),
        indeterminate: result.indeterminate.map((r) => r.route),
      },
    }),
  };
  if (stateRoot) writeOut(statePath(stateRoot, 'diff.json'), report);
  writeOut(values.out, report);
  if (values.format === 'json') {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else if (values.format === 'markdown') {
    process.stdout.write(formatMarkdown(diff, result) + '\n');
  } else {
    process.stdout.write(
      formatText(diff, { color: useColor(values['no-color']), showUnchanged: values['show-unchanged'] }) + '\n',
    );
    if (result) {
      process.stdout.write('\n');
      for (const m of result.messages) process.stdout.write(`  ${m}\n`);
      const passed = values['styles-only']
        ? `no unexpected style changes on checked pages (expected ${expect.join(', ')})`
        : `only ${expect.join(', ')} changed`;
      process.stdout.write(result.ok ? `\n✔ verified: ${passed}\n` : `\n✘ verification failed\n`);
    }
  }
  if (diagnosis && values.format !== 'json') {
    process.stdout.write(
      diagnosis.stable
        ? '\nDoctor passed. Both builds match.\n'
        : '\nDoctor found differences or incomplete coverage.\n',
    );
    for (const tip of diagnosis.advice) process.stdout.write(`- ${tip}\n`);
  }
  return (result && !result.ok) || (diagnosis && !diagnosis.stable) ? 1 : 0;
}

/** The project set up with `init` that the command was run in. */
function project(): { root: string; config: ProjectConfig } {
  const root = findProjectRoot(process.cwd());
  if (!root) fail(`this folder is not set up yet; run route-impact init here first (or pass two build folders)`);
  return { root, config: readConfig(root) };
}

function checkpoint(root: string, name: string): CheckpointMeta {
  const meta = readCheckpoint(root, name);
  if (!meta) {
    const names = listCheckpoints(root).map((c) => c.name);
    fail(
      `there is no checkpoint "${name}"${names.length ? `; saved: ${names.join(', ')}` : '; save one with route-impact save'}`,
    );
  }
  return meta;
}

/** " · main@1a2b3c4 · 2026-12-14 13:05" for a checkpoint, as far as it is known. */
function describe(meta: CheckpointMeta): string {
  const where = meta.commit
    ? `${meta.branch ?? 'detached'}@${meta.commit.slice(0, 7)}${meta.dirty ? '+changes' : ''}`
    : undefined;
  // Local time, to the minute.
  const d = new Date(meta.savedAt);
  const two = (n: number) => String(n).padStart(2, '0');
  const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  return [where, when]
    .filter(Boolean)
    .map((part) => ` · ${part}`)
    .join('');
}

async function cmdInit(argv: string[]): Promise<number> {
  const { values } = parseArgs({
    args: argv,
    options: {
      build: { type: 'string' },
      output: { type: 'string' },
      framework: { type: 'string' },
      'no-build': { type: 'boolean' },
      styles: { type: 'boolean' },
      serve: { type: 'string' },
      url: { type: 'string' },
      browser: { type: 'string' },
    },
  });
  const root = process.cwd();
  const { config, checkpoint: meta } = initProject(root, {
    build: values.build,
    output: values.output,
    framework: values.framework,
    noBuild: values['no-build'],
    styles: values.styles,
    serve: values.serve,
    url: values.url,
    browser: values.browser,
  });
  const styles = values.styles ? await recordStyles(root, config, meta.name, styleFlags(values, config)) : undefined;
  process.stdout.write(
    [
      `Set up route-impact in ${STATE_DIR}/ (git-ignored).`,
      `  framework   ${meta.framework}${meta.frameworkVersion ? ` ${meta.frameworkVersion}` : ''}, ${meta.routes} routes`,
      `  build       ${config.build ?? '(none: build yourself, then use --no-build)'}`,
      `  output      ${config.output}`,
      `  checkpoint  "${meta.name}"${describe(meta)}`,
      ...(styles ? [`  styles      computed styles of ${summarizeStyles(styles)} (${styles.browser})`] : []),
      '',
      'Next: make a change, then run',
      `  route-impact verify --expect /your-page${styles ? ' --styles' : ''}`,
      '',
    ].join('\n'),
  );
  if (meta.dirty) process.stdout.write('Note: there were uncommitted changes when the checkpoint was saved.\n');
  return 0;
}

async function cmdSave(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      'no-build': { type: 'boolean' },
      default: { type: 'boolean' },
      styles: { type: 'boolean' },
      'no-styles': { type: 'boolean' },
      serve: { type: 'string' },
      url: { type: 'string' },
      browser: { type: 'string' },
    },
  });
  const { root, config } = project();
  const name = positionals[0] ?? config.default;
  if (!values['no-build']) {
    if (!config.build) fail(`no build command is set in ${STATE_DIR}/config.json; build yourself and pass --no-build`);
    runBuild(root, config.build);
  }
  const meta = saveCheckpoint(root, config, name);
  if (values.default && config.default !== name) writeConfig(root, { ...config, default: name });
  const isDefault = values.default || config.default === name;
  const styles =
    values.styles || (config.styles && !values['no-styles'])
      ? await recordStyles(root, config, name, styleFlags(values, config))
      : undefined;
  process.stdout.write(
    `Saved checkpoint "${meta.name}"${describe(meta)} · ${meta.routes} routes${isDefault ? ' (default)' : ''}\n`,
  );
  if (styles) process.stdout.write(`  with the computed styles of ${summarizeStyles(styles)}\n`);
  return 0;
}

function cmdCheckpoints(argv: string[]): number {
  const { values } = parseArgs({ args: argv, options: { json: { type: 'boolean' } } });
  const { root, config } = project();
  const all = listCheckpoints(root);
  if (values.json) {
    process.stdout.write(JSON.stringify({ default: config.default, checkpoints: all }, null, 2) + '\n');
    return 0;
  }
  if (!all.length) process.stdout.write('No checkpoints yet. Save one with: route-impact save\n');
  const width = Math.max(...all.map((c) => c.name.length), 4);
  for (const c of all) {
    process.stdout.write(
      `${c.name === config.default ? '*' : ' '} ${c.name.padEnd(width)}${describe(c)} · ${c.routes} routes\n`,
    );
  }
  if (all.length) process.stdout.write(`\n* default: used by diff and verify unless you pass --from <name>\n`);
  return 0;
}

function cmdRemove(argv: string[]): number {
  const { positionals } = parseArgs({ args: argv, allowPositionals: true, options: {} });
  const name = positionals[0];
  if (!name) fail('remove needs a checkpoint name; see route-impact checkpoints');
  const { root, config } = project();
  if (!removeCheckpoint(root, name)) fail(`there is no checkpoint "${name}"`);
  process.stdout.write(`Removed checkpoint "${name}".\n`);
  if (name === config.default)
    process.stdout.write(`It was the default: save a new one with route-impact save before the next diff or verify.\n`);
  return 0;
}

function cmdRoutes(argv: string[]): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { framework: { type: 'string' }, json: { type: 'boolean' } },
  });
  let target = positionals[0];
  if (!target) {
    const root = findProjectRoot(process.cwd());
    if (!root) fail('routes needs <build>');
    target = path.join(root, readConfig(root).output);
  }
  const model = loadBuild(target, values.framework);
  if (values.json) {
    const { routeHashes } = normalizeBuild(model);
    const routes = model.routes.map((r) => ({ ...r, hash: routeHashes[r.route] }));
    process.stdout.write(
      JSON.stringify(
        { framework: model.framework, version: model.frameworkVersion, routes, notes: model.notes },
        null,
        2,
      ) + '\n',
    );
    return 0;
  }
  process.stdout.write(
    `${model.framework}${model.frameworkVersion ? ` ${model.frameworkVersion}` : ''} · ${model.routes.length} routes · ${model.root}\n`,
  );
  for (const r of model.routes) {
    const counts = new Map<string, number>();
    for (const a of r.assets) counts.set(a.role, (counts.get(a.role) ?? 0) + 1);
    process.stdout.write(`  ${r.route.padEnd(32)} ${[...counts].map(([k, v]) => `${v} ${k}`).join(', ')}\n`);
  }
  for (const n of model.notes) process.stdout.write(`  note: ${n}\n`);
  return 0;
}

function e2eRunner(root: string): string | undefined {
  let entry: string;
  try {
    entry = createRequire(path.join(root, 'package.json')).resolve('e2e');
  } catch {
    return undefined;
  }
  // e2e exports the SDK but not the CLI. Resolve its bin from the same package.
  for (let dir = path.dirname(entry); dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const file = path.join(dir, 'package.json');
    if (!fs.existsSync(file)) continue;
    const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (pkg.name === 'e2e' && pkg.bin?.e2e) return path.resolve(dir, pkg.bin.e2e);
  }
  return undefined;
}

function cmdE2E(argv: string[]): number {
  const [sub, ...rest] = argv;
  const dashdash = rest.indexOf('--');
  const own = dashdash >= 0 ? rest.slice(0, dashdash) : rest;
  const passthrough = dashdash >= 0 ? rest.slice(dashdash + 1) : [];
  const { values } = parseArgs({
    args: own,
    options: {
      report: { type: 'string' },
      build: { type: 'string' },
      framework: { type: 'string' },
      cache: { type: 'string' },
      'base-path': { type: 'string' },
      out: { type: 'string' },
      diff: { type: 'string' },
      map: { type: 'string' },
      list: { type: 'string' },
      'changed-files': { type: 'string' },
      project: { type: 'string', default: '.' },
      format: { type: 'string', default: 'text' },
      unattributed: { type: 'string', default: 'run-all' },
    },
  });
  const projectRoot = path.resolve(values.project!);

  if (sub === 'index') {
    const report = readJsonFile<E2EReport>(values.report ?? path.join(projectRoot, '.e2e', 'report.json'), 'report');
    const set = findProjectRoot(projectRoot);
    const build = values.build ?? (set ? path.join(set, readConfig(set).output) : undefined);
    if (!build) fail('e2e index needs --build <dir> to know the routes');
    const routes = loadBuild(build, values.framework).routes.map((r) => r.route);
    const cacheDir = values.cache ?? path.join(projectRoot, '.e2e', 'cache');
    const map = buildTestViewMap({ report, routes, projectRoot, cacheDir, basePath: values['base-path'] });
    const out = values.out ?? path.join(projectRoot, '.route-impact', 'test-views.json');
    if (path.resolve(out).startsWith(statePath(projectRoot) + path.sep)) ensureState(projectRoot);
    writeOut(out, map);
    const tests = Object.values(map.tests);
    process.stdout.write(`indexed ${tests.length} tests against ${routes.length} routes → ${out}\n`);
    const partial = tests.filter((t) => !t.complete || t.views.length === 0).length;
    if (partial) process.stdout.write(`  ${partial} test(s) have no complete mapping and will always run\n`);
    return 0;
  }

  if (sub === 'select' || sub === 'run') {
    if (!['text', 'json', 'args'].includes(values.format!)) fail('use --format text, json or args');
    if (sub === 'run' && values.list) fail('--list is for e2e select. Run uses the current test suite');
    const diffFile = values.diff ?? statePath(projectRoot, 'diff.json');
    const mapFile = values.map ?? statePath(projectRoot, 'test-views.json');
    const diff = fs.existsSync(diffFile) ? readJsonFile<DiffResult>(diffFile, 'diff') : undefined;
    const map = fs.existsSync(mapFile) ? readJsonFile<TestViewMap>(mapFile, 'map') : undefined;
    const runner = e2eRunner(projectRoot);
    if (!runner && sub === 'run') fail('install e2e in the project before running route-impact e2e run');
    let list: { pairs: E2EListPair[] } | undefined;
    if (values.list) {
      list = readJsonFile(values.list, 'list');
    } else if (runner) {
      const flags = passthrough.flatMap((arg, i) =>
        arg.startsWith('--config=') ? [arg] : arg === '--config' ? passthrough.slice(i, i + 2) : [],
      );
      const result = spawnSync(process.execPath, [runner, 'list', '--reporter', 'json', ...flags], {
        cwd: projectRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
        maxBuffer: 64 * 1024 * 1024,
      });
      if (result.error) throw result.error;
      if (result.status !== 0) return result.status ?? 1;
      list = JSON.parse(result.stdout);
    }
    if ((values.list || runner) && !Array.isArray(list?.pairs)) fail('invalid e2e list. Expected a pairs array');
    const candidates = list && listCandidates(list.pairs);
    const changedFiles = values['changed-files']
      ? fs.readFileSync(values['changed-files'], 'utf8').split('\n').filter(Boolean)
      : undefined;
    const sel = selectTests({
      diff,
      map,
      candidates,
      changedFiles,
      projectRoot,
      unattributed: values['unattributed'] === 'ignore' ? 'ignore' : 'run-all',
    });
    const cands =
      candidates ?? Object.entries(map?.tests ?? {}).map(([id, t]) => ({ id, file: t.file, source: t.source }));
    const args = sel.runAll ? [] : selectionArgs(sel, cands, map);

    if (sub === 'run') {
      if (!sel.runAll && args.length === 0) {
        process.stdout.write(`${sel.note}\nroute-impact: no test visits a changed view; nothing to run.\n`);
        return 0;
      }
      process.stderr.write(`${sel.note}\n`);
      const cmd = ['run', ...args, ...passthrough];
      process.stderr.write(`$ e2e ${cmd.join(' ')}\n`);
      const res = spawnSync(process.execPath, [runner!, ...cmd], { stdio: 'inherit', cwd: projectRoot });
      return res.status ?? 1;
    }
    if (values.format === 'json') {
      process.stdout.write(JSON.stringify({ ...sel, args }, null, 2) + '\n');
    } else if (values.format === 'args') {
      process.stdout.write(args.join(' ') + '\n');
    } else {
      process.stdout.write(`${sel.note}\n`);
      if (sel.runAll) process.stdout.write(`  run all: ${sel.runAll}\n`);
      for (const k of sel.keep) process.stdout.write(`  run   ${k.id} — ${k.reason}\n`);
      for (const [id, reason] of Object.entries(sel.exclude)) process.stdout.write(`  skip  ${id} — ${reason}\n`);
      for (const r of sel.rerecord) {
        process.stdout.write(
          `  re-record ${r.file}${r.line ? `:${r.line}` : ''}: replay recordings on changed views (${r.recordings.length})\n`,
        );
      }
      if (!sel.runAll && args.length) process.stdout.write(`\nnpx e2e run ${args.join(' ')}\n`);
    }
    return 0;
  }
  fail(`unknown e2e command "${sub ?? ''}" (index, select, run)`);
}

function main(argv: string[]): number | Promise<number> {
  const [cmd, ...rest] = argv;
  try {
    switch (cmd) {
      case 'doctor':
        return cmdDiff(rest, false, true);
      case 'diff':
        return cmdDiff(rest, false);
      case 'verify':
        return cmdDiff(rest, true);
      case 'routes':
        return cmdRoutes(rest);
      case 'init':
        return cmdInit(rest);
      case 'save':
        return cmdSave(rest);
      case 'checkpoints':
        return cmdCheckpoints(rest);
      case 'remove':
        return cmdRemove(rest);
      case 'playwright':
        return cmdPlaywright(rest);
      case 'e2e':
        return cmdE2E(rest);
      case undefined:
      case '-h':
      case '--help':
      case 'help':
        process.stdout.write(HELP);
        return cmd === undefined ? 2 : 0;
      case '--version':
      case '-v':
        process.stdout.write(
          `${JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version}\n`,
        );
        return 0;
      default:
        fail(`unknown command "${cmd}"; see route-impact --help`);
    }
  } catch (e) {
    fail((e as Error).message);
  }
}

// Exit quietly when the reader goes away (`route-impact routes . | head`).
process.stdout.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EPIPE') process.exit(process.exitCode ?? 0);
  throw e;
});

Promise.resolve(main(process.argv.slice(2))).then(
  (code) => {
    process.exitCode = code;
  },
  (e: unknown) => fail((e as Error).message),
);
