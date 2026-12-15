import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadBuild } from '../adapters/index.ts';
import { ensureState, statePath } from '../project.ts';
import type { DiffResult } from '../types.ts';
import { buildPlaywrightMap, selectPlaywrightTests, type PlaywrightMap, type PlaywrightSuite } from './selection.ts';

function playwrightCLI() {
  try {
    return createRequire(path.resolve('package.json')).resolve('@playwright/test/cli');
  } catch {
    throw new Error('install @playwright/test in the project before running route-impact playwright');
  }
}

function readMap(file: string): PlaywrightMap | undefined {
  if (!fs.existsSync(file)) return;
  const map = JSON.parse(fs.readFileSync(file, 'utf8')) as PlaywrightMap;
  if (
    map?.schema !== 'route-impact/test-views-1' ||
    !map.playwright ||
    !map.tests ||
    Object.values(map.tests).some((t) => !Array.isArray(t.views) || !Array.isArray(t.unmatched))
  ) {
    throw new Error('invalid Playwright map in ' + file);
  }
  return map;
}

function readDiff(file: string): DiffResult | undefined {
  if (!fs.existsSync(file)) return;
  const diff = JSON.parse(fs.readFileSync(file, 'utf8')) as DiffResult;
  if (
    diff?.schema !== 'route-impact/diff-1' ||
    !Array.isArray(diff.unattributed) ||
    !Array.isArray(diff.routes) ||
    diff.routes.some(
      (r) => !r.route || !['changed', 'added', 'removed', 'indeterminate', 'unchanged'].includes(r.status),
    )
  ) {
    throw new Error('invalid route diff in ' + file);
  }
  return diff;
}

export function cmdPlaywright([sub, ...rest]: string[]): number {
  if (sub !== 'index' && sub !== 'select' && sub !== 'run') throw new Error('expected playwright index, select or run');
  const split = rest.indexOf('--');
  const passthrough = split < 0 ? [] : rest.slice(split + 1);
  const reserved = passthrough.find(
    (arg) =>
      /^--(list|test-list(-invert)?|shard|ui|debug|watch)(=|$)/.test(arg) ||
      (sub !== 'run' && /^--reporter(=|$)/.test(arg)),
  );
  if (reserved) throw new Error('unsupported Playwright argument ' + reserved);
  const { values } = parseArgs({
    args: split < 0 ? rest : rest.slice(0, split),
    options: {
      build: { type: 'string' },
      framework: { type: 'string' },
      'base-path': { type: 'string' },
      out: { type: 'string' },
      diff: { type: 'string' },
      map: { type: 'string' },
      'changed-files': { type: 'string' },
      format: { type: 'string' },
    },
  });
  const indexing = sub === 'index';
  const allowed = indexing ? ['build', 'framework', 'base-path', 'out'] : ['diff', 'map', 'changed-files'];
  if (sub === 'select') allowed.push('format');
  for (const key of Object.keys(values)) {
    if (!allowed.includes(key)) throw new Error('unexpected option --' + key);
  }
  if (values.format !== undefined && !['text', 'json'].includes(values.format))
    throw new Error('expected --format text or json');
  if (indexing && !values.build) throw new Error('playwright index needs --build <dir>');
  if (values['base-path'] && !values['base-path'].startsWith('/')) throw new Error('--base-path must start with /');
  const routes = indexing ? loadBuild(values.build!, values.framework).routes.map((r) => r.route) : [];
  const root = process.cwd();
  const diff = !indexing ? readDiff(values.diff ?? statePath(root, 'diff.json')) : undefined;
  const map = !indexing ? readMap(values.map ?? statePath(root, 'playwright.json')) : undefined;
  const changedFiles = values['changed-files']
    ? fs.readFileSync(values['changed-files'], 'utf8').split(/\r?\n/).filter(Boolean)
    : [];
  const cli = playwrightCLI();
  const reporter = fileURLToPath(
    new URL(import.meta.url.endsWith('.ts') ? './reporter.ts' : './reporter.js', import.meta.url),
  );
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-pw-'));
  try {
    const report = path.join(tmp, 'suite.json');
    const capture = indexing ? ['--reporter=line,' + reporter] : ['--list', '--reporter=' + reporter];
    const result = spawnSync(process.execPath, [cli, 'test', ...passthrough, ...capture], {
      env: { ...process.env, ROUTE_IMPACT_PW_REPORT: report, ROUTE_IMPACT_PW_INDEX: indexing ? '1' : '0' },
      stdio: ['inherit', 2, 2],
    });
    if (result.error) throw result.error;
    if (result.status !== 0) return result.status ?? 1;
    const suite = JSON.parse(fs.readFileSync(report, 'utf8')) as PlaywrightSuite;
    if (indexing) {
      const index = buildPlaywrightMap({ suite, routes, basePath: values['base-path'] });
      const mapped = Object.values(index.tests).filter(
        (t) => t.complete && t.views.length && !t.unmatched.length,
      ).length;
      const out = values.out ?? statePath(root, 'playwright.json');
      if (path.resolve(out).startsWith(statePath(root) + path.sep)) ensureState(root);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(index, null, 2) + '\n');
      process.stdout.write('Mapped ' + mapped + ' of ' + suite.tests.length + ' Playwright tests → ' + out + '\n');
      if (!mapped)
        process.stderr.write(
          'No complete mappings. Import test from route-impact/playwright and check --build and --base-path.\n',
        );
      return 0;
    }

    const selection = selectPlaywrightTests({ suite, diff, map, changedFiles });
    const { keep, skip, runAll } = selection;
    const note =
      'route-impact: selected ' +
      keep.length +
      ' of ' +
      suite.tests.length +
      ' Playwright tests' +
      (runAll ? ' (' + runAll + ')' : '') +
      '\n';
    if (sub === 'select') {
      if (values.format === 'json') process.stdout.write(JSON.stringify(selection, null, 2) + '\n');
      else {
        process.stdout.write(note);
        for (const t of keep) process.stdout.write('  run   ' + t.test + ' — ' + t.reason + '\n');
        for (const t of skip) process.stdout.write('  skip  ' + t.test + ' — ' + t.reason + '\n');
      }
      return 0;
    }
    process.stderr.write(note);
    if (!keep.length) return 0;
    const args = [cli, 'test', ...passthrough];
    if (skip.length) {
      // Exclude known unchanged cases only. Newly discovered tests still run.
      const list = path.join(tmp, 'skip.txt');
      fs.writeFileSync(list, skip.map((t) => t.test).join('\n') + '\n');
      args.push('--test-list-invert', list);
    }
    const run = spawnSync(process.execPath, args, { stdio: 'inherit' });
    if (run.error) throw run.error;
    return run.status ?? 1;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
