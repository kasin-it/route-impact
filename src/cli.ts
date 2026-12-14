#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { adapters, loadBuild } from './adapters/index.ts';
import { buildTestViewMap, type TestViewMap } from './e2e/map.ts';
import { selectTests, selectionArgs, type SelectCandidate } from './e2e/select.ts';
import type { E2EListPair, E2EReport } from './e2e/types.ts';
import { compareBuilds } from './index.ts';
import {
  checkpointBuildDir,
  checkpointWarnings,
  findProjectRoot,
  initProject,
  listCheckpoints,
  readCheckpoint,
  readConfig,
  removeCheckpoint,
  runBuild,
  saveCheckpoint,
  statePath,
  writeConfig,
  STATE_DIR,
  type CheckpointMeta,
  type ProjectConfig,
} from './project.ts';
import { formatMarkdown, formatText } from './report.ts';
import type { DiffResult } from './types.ts';
import { verifyDiff } from './verify.ts';

const HELP = `route-impact — which routes did a change actually affect?

In a project (after init, everything is kept in the git-ignored ${STATE_DIR}/ folder):
  route-impact init [--build <command>] [--output <folder>] [--no-build]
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
  route-impact e2e select --diff <diff.json> --map <test-views.json> [--list <e2e-list.json>] [--format text|json|args]
  route-impact e2e run --diff <diff.json> --map <test-views.json> [-- <extra e2e run flags>]

A build is the framework's output directory (.next, .svelte-kit/output, build,
dist, .output, dist/<app>) or the project root containing it.

Project options:
  --from <checkpoint>     Compare against this checkpoint instead of the default one
  --to <checkpoint>       Compare up to this checkpoint instead of the current build
  --no-build              Use the build output that is already there
  --default               With save: make this checkpoint the default

Options:
  --framework <name>      Skip auto-detection (${adapters.map((a) => a.name).join(', ')})
  --format <fmt>          text (default), json or markdown
  --out <file>            Also write the JSON result to a file
  --show-unchanged        List unchanged routes too
  --no-color              Plain output

verify:
  --expect <routes>       Routes allowed to change: one, or several separated by commas.
                          Repeatable. Globs: /shop/*, /docs/**
  --allow-indeterminate   Don't fail on routes that can't be ruled out
  --require-change        Fail if an expected route did not change
  --fail-on-unattributed  Fail on changed files that belong to no route

Exit codes: 0 ok, 1 verification failed, 2 usage or input error.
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

function cmdDiff(argv: string[], verify: boolean): number {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      framework: { type: 'string' },
      format: { type: 'string', default: 'text' },
      out: { type: 'string' },
      'show-unchanged': { type: 'boolean' },
      'no-color': { type: 'boolean' },
      expect: { type: 'string', multiple: true },
      'allow-indeterminate': { type: 'boolean' },
      'require-change': { type: 'boolean' },
      'fail-on-unattributed': { type: 'boolean' },
      from: { type: 'string' },
      to: { type: 'string' },
      'no-build': { type: 'boolean' },
    },
  });
  const what = verify ? 'verify' : 'diff';
  // `--expect /checkout,/cart` is the same as `--expect /checkout --expect /cart`.
  const expect = (values.expect ?? []).flatMap((value) => value.split(',')).map((route) => route.trim()).filter(Boolean);
  if (positionals.length === 1 || positionals.length > 2) {
    const hint = values.expect?.length ? ' To expect several routes, separate them with commas (--expect /checkout,/cart) or repeat --expect.' : '';
    fail(`${what} takes two build folders, or none inside a project set up with route-impact init.${hint}`);
  }
  if (verify && !expect.length) fail('verify needs at least one --expect <route>');
  let diff: DiffResult;
  if (positionals.length === 2) {
    if (values.from || values.to) fail('--from and --to name checkpoints; they cannot be combined with build folders');
    diff = compareBuilds(positionals[0]!, positionals[1]!, { framework: values.framework });
  } else {
    // Project mode: a saved checkpoint against the current build (or another checkpoint).
    const { root, config } = project();
    const from = checkpoint(root, values.from ?? config.default);
    for (const w of checkpointWarnings(root, from)) process.stderr.write(`route-impact: warning: ${w}\n`);
    let head: string;
    let headLabel: string;
    if (values.to) {
      head = checkpointBuildDir(root, checkpoint(root, values.to).name);
      headLabel = `checkpoint "${values.to}"`;
    } else {
      if (!values['no-build']) {
        if (!config.build) fail(`no build command is set in ${STATE_DIR}/config.json; build yourself and pass --no-build`);
        runBuild(root, config.build);
      }
      head = path.join(root, config.output);
      headLabel = `${config.output} (current build)`;
    }
    diff = compareBuilds(checkpointBuildDir(root, from.name), head, {
      framework: values.framework ?? config.framework,
      baseLabel: `checkpoint "${from.name}"${describe(from)}`,
      headLabel,
    });
    writeOut(statePath(root, 'diff.json'), diff);
  }
  const result = verify
    ? verifyDiff(diff, {
        expect,
        allowIndeterminate: values['allow-indeterminate'],
        requireChange: values['require-change'],
        failOnUnattributed: values['fail-on-unattributed'],
      })
    : undefined;
  writeOut(values.out, diff);
  if (values.format === 'json') {
    process.stdout.write(JSON.stringify(result ? { ...diff, verify: { ok: result.ok, messages: result.messages } } : diff, null, 2) + '\n');
  } else if (values.format === 'markdown') {
    process.stdout.write(formatMarkdown(diff, result) + '\n');
  } else {
    process.stdout.write(formatText(diff, { color: useColor(values['no-color']), showUnchanged: values['show-unchanged'] }) + '\n');
    if (result) {
      process.stdout.write('\n');
      for (const m of result.messages) process.stdout.write(`  ${m}\n`);
      process.stdout.write(result.ok ? `\n✔ verified: only ${expect.join(', ')} changed\n` : `\n✘ verification failed\n`);
    }
  }
  return result && !result.ok ? 1 : 0;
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
    fail(`there is no checkpoint "${name}"${names.length ? `; saved: ${names.join(', ')}` : '; save one with route-impact save'}`);
  }
  return meta;
}

/** " · main@1a2b3c4 · 2026-12-14 13:05" for a checkpoint, as far as it is known. */
function describe(meta: CheckpointMeta): string {
  const where = meta.commit ? `${meta.branch ?? 'detached'}@${meta.commit.slice(0, 7)}${meta.dirty ? '+changes' : ''}` : undefined;
  // Local time, to the minute.
  const d = new Date(meta.savedAt);
  const two = (n: number) => String(n).padStart(2, '0');
  const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  return [where, when].filter(Boolean).map((part) => ` · ${part}`).join('');
}

function cmdInit(argv: string[]): number {
  const { values } = parseArgs({
    args: argv,
    options: { build: { type: 'string' }, output: { type: 'string' }, framework: { type: 'string' }, 'no-build': { type: 'boolean' } },
  });
  const root = process.cwd();
  const { config, checkpoint: meta } = initProject(root, { build: values.build, output: values.output, framework: values.framework, noBuild: values['no-build'] });
  process.stdout.write(
    [
      `Set up route-impact in ${STATE_DIR}/ (git-ignored).`,
      `  framework   ${meta.framework}${meta.frameworkVersion ? ` ${meta.frameworkVersion}` : ''}, ${meta.routes} routes`,
      `  build       ${config.build ?? '(none: build yourself, then use --no-build)'}`,
      `  output      ${config.output}`,
      `  checkpoint  "${meta.name}"${describe(meta)}`,
      '',
      'Next: make a change, then run',
      '  route-impact verify --expect /your-page',
      '',
    ].join('\n'),
  );
  if (meta.dirty) process.stdout.write('Note: there were uncommitted changes when the checkpoint was saved.\n');
  return 0;
}

function cmdSave(argv: string[]): number {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { 'no-build': { type: 'boolean' }, default: { type: 'boolean' } } });
  const { root, config } = project();
  const name = positionals[0] ?? config.default;
  if (!values['no-build']) {
    if (!config.build) fail(`no build command is set in ${STATE_DIR}/config.json; build yourself and pass --no-build`);
    runBuild(root, config.build);
  }
  const meta = saveCheckpoint(root, config, name);
  if (values.default && config.default !== name) writeConfig(root, { ...config, default: name });
  const isDefault = values.default || config.default === name;
  process.stdout.write(`Saved checkpoint "${meta.name}"${describe(meta)} · ${meta.routes} routes${isDefault ? ' (default)' : ''}\n`);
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
    process.stdout.write(`${c.name === config.default ? '*' : ' '} ${c.name.padEnd(width)}${describe(c)} · ${c.routes} routes\n`);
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
  if (name === config.default) process.stdout.write(`It was the default: save a new one with route-impact save before the next diff or verify.\n`);
  return 0;
}

function cmdRoutes(argv: string[]): number {
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: { framework: { type: 'string' }, json: { type: 'boolean' } } });
  let target = positionals[0];
  if (!target) {
    const root = findProjectRoot(process.cwd());
    if (!root) fail('routes needs <build>');
    target = path.join(root, readConfig(root).output);
  }
  const model = loadBuild(target, values.framework);
  if (values.json) {
    process.stdout.write(JSON.stringify({ framework: model.framework, version: model.frameworkVersion, routes: model.routes, notes: model.notes }, null, 2) + '\n');
    return 0;
  }
  process.stdout.write(`${model.framework}${model.frameworkVersion ? ` ${model.frameworkVersion}` : ''} · ${model.routes.length} routes · ${model.root}\n`);
  for (const r of model.routes) {
    const counts = new Map<string, number>();
    for (const a of r.assets) counts.set(a.role, (counts.get(a.role) ?? 0) + 1);
    process.stdout.write(`  ${r.route.padEnd(32)} ${[...counts].map(([k, v]) => `${v} ${k}`).join(', ')}\n`);
  }
  for (const n of model.notes) process.stdout.write(`  note: ${n}\n`);
  return 0;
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
      'unattributed': { type: 'string', default: 'run-all' },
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
    writeOut(out, map);
    const tests = Object.values(map.tests);
    process.stdout.write(`indexed ${tests.length} tests against ${routes.length} routes → ${out}\n`);
    const partial = tests.filter((t) => !t.complete || t.views.length === 0).length;
    if (partial) process.stdout.write(`  ${partial} test(s) have no complete mapping and will always run\n`);
    return 0;
  }

  if (sub === 'select' || sub === 'run') {
    // Both default to the files that project mode keeps in .route-impact/.
    const inState = (file: string) => (fs.existsSync(path.join(projectRoot, STATE_DIR, file)) ? path.join(projectRoot, STATE_DIR, file) : undefined);
    const diff = readJsonFile<DiffResult>(values.diff ?? inState('diff.json'), 'diff');
    const map = readJsonFile<TestViewMap>(values.map ?? inState('test-views.json'), 'map');
    let candidates: SelectCandidate[] | undefined;
    if (values.list) {
      const list = readJsonFile<{ pairs?: E2EListPair[] }>(values.list, 'list');
      const seen = new Set<string>();
      candidates = (list.pairs ?? [])
        .filter((p) => p.kind !== 'setup' && !seen.has(p.id) && seen.add(p.id))
        .map((p) => ({ id: p.id, file: p.file, tags: p.tags, source: p.source }));
    }
    const changedFiles = values['changed-files'] ? fs.readFileSync(values['changed-files'], 'utf8').split('\n').filter(Boolean) : undefined;
    const sel = selectTests({ diff, map, candidates, changedFiles, projectRoot, unattributed: values['unattributed'] === 'ignore' ? 'ignore' : 'run-all' });
    const cands = candidates ?? Object.entries(map.tests).map(([id, t]) => ({ id, file: t.file, source: t.source }));
    const args = sel.runAll ? [] : selectionArgs(sel, cands, map);

    if (sub === 'run') {
      if (!sel.runAll && args.length === 0) {
        process.stdout.write(`${sel.note}\nroute-impact: no test visits a changed view; nothing to run.\n`);
        return 0;
      }
      process.stderr.write(`${sel.note}\n`);
      const cmd = ['e2e', 'run', ...args, ...passthrough];
      process.stderr.write(`$ npx ${cmd.join(' ')}\n`);
      const res = spawnSync('npx', cmd, { stdio: 'inherit', cwd: projectRoot });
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
        process.stdout.write(`  re-record ${r.file}${r.line ? `:${r.line}` : ''}: replay recordings on changed views (${r.recordings.length})\n`);
      }
      if (!sel.runAll && args.length) process.stdout.write(`\nnpx e2e run ${args.join(' ')}\n`);
    }
    return 0;
  }
  fail(`unknown e2e command "${sub ?? ''}" (index, select, run)`);
}

function main(argv: string[]): number {
  const [cmd, ...rest] = argv;
  try {
    switch (cmd) {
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
        process.stdout.write(`${JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version}\n`);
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

process.exitCode = main(process.argv.slice(2));
