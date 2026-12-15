import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it, type TestContext } from 'node:test';
import { compareBuilds, doctor, explainDiff, verifyDiff } from '../src/index.ts';

const cli = path.resolve('src/cli.ts');

function project(t: TestContext) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-git-'));
  t.after(() => fs.rmSync(repo, { recursive: true, force: true }));
  const root = path.join(repo, 'apps', 'shop');
  fs.mkdirSync(root, { recursive: true });
  const git = (...args: string[]) => {
    const res = spawnSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
      cwd: repo,
      encoding: 'utf8',
    });
    assert.equal(res.status, 0, res.stderr);
    return res.stdout.trim();
  };
  const write = (file: string, value: string) => fs.writeFileSync(path.join(root, file), value);
  const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
  fs.cpSync(path.resolve('examples/static-html/site'), path.join(root, 'site'), { recursive: true });
  fs.copyFileSync(path.resolve('examples/static-html/build.mjs'), path.join(root, 'build.mjs'));
  write('package.json', JSON.stringify({ scripts: { build: 'node build.mjs' } }));
  write('.gitignore', 'dist/\n');
  git('init', '-q', '-b', 'main');
  git('add', '.');
  git('commit', '-qm', 'main');
  git('switch', '-qc', 'feature');
  return { root, git, write, read, run };
}

it('compares a Git base against dirty nested app files and keeps the checkout and index intact', (t) => {
  const { git, write, read, run } = project(t);
  write('site/assets/price.js', read('site/assets/price.js').replace('toFixed(3)', 'toFixed(1)'));
  git('add', '.');
  write('site/about/index.html', 'About!');
  const status = git('status', '--porcelain');
  const worktrees = git('worktree', 'list', '--porcelain');
  const res = run(
    'verify',
    '--base',
    'main',
    '--expect',
    '/checkout,/about',
    '--format',
    'json',
    '--out',
    'result.json',
  );
  assert.equal(res.status, 1, res.stderr);
  const data = JSON.parse(res.stdout);
  assert.deepEqual(data.verify.unexpected, ['/shop']);
  assert.deepEqual(data.summary.changed, ['/about', '/checkout', '/shop']);
  assert.equal(data.base, 'main@' + git('rev-parse', 'main'));
  assert.ok(
    data.explanations.some(
      (e: { kind: string; unexpected: string[] }) => e.kind === 'shared-asset' && e.unexpected.includes('/shop'),
    ),
  );
  assert.deepEqual(JSON.parse(read('result.json')), data);
  assert.deepEqual(JSON.parse(read('.route-impact/diff.json')), data);
  assert.equal(git('worktree', 'list', '--porcelain'), worktrees);
  assert.equal(git('status', '--porcelain').replace('\n?? apps/shop/result.json', ''), status);
  assert.equal(read('site/about/index.html'), 'About!');
  assert.equal(git('branch', '--show-current'), 'feature');
  const pass = run('verify', '--base', 'HEAD', '--install', 'none', '--expect', '/checkout,/about,/shop');
  assert.equal(pass.status, 0, pass.stderr);
});

it('removes temporary worktrees on failure and refuses conflicting or invalid inputs', (t) => {
  const { git, run } = project(t);
  const before = git('worktree', 'list', '--porcelain');
  for (const args of [
    ['diff', '--base', 'missing-revision'],
    ['diff', '--base', 'main', '--from', 'base'],
    ['diff', '--base', 'main', '--no-build'],
    ['diff', '--base', 'main', '--build', 'node missing.mjs'],
    ['diff', '--base', 'main', '--install', 'node missing.mjs'],
    ['doctor', '--no-build'],
    ['doctor', '--styles-only'],
  ]) {
    const res = run(...args);
    assert.equal(res.status, 2, args.join(' '));
    assert.equal(res.stdout, '');
    assert.equal(git('worktree', 'list', '--porcelain'), before);
  }
});

it('doctor rebuilds twice, diagnoses unstable routes and leaves saved state alone', async (t) => {
  const { root, write, read, run } = project(t);
  assert.equal(run('init', '--build', 'node build.mjs').status, 0);
  const saved = read('.route-impact/checkpoints/base/meta.json');
  write('.route-impact/diff.json', 'previous report');
  const stable = run('doctor', '--format', 'json');
  assert.equal(stable.status, 0, stable.stderr);
  assert.equal(JSON.parse(stable.stdout).doctor.stable, true);
  write(
    'build.mjs',
    read('build.mjs') +
      `
    const counter = path.join(here, 'counter');
    const count = fs.existsSync(counter) ? Number(fs.readFileSync(counter)) + 1 : 1;
    fs.writeFileSync(counter, String(count));
    fs.appendFileSync(path.join(out, 'about/index.html'), String(count));
  `,
  );
  const result = run('doctor', '--format', 'json');
  assert.equal(result.status, 1, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.equal(read('counter'), '2');
  assert.equal(data.doctor.stable, false);
  assert.deepEqual(data.doctor.unstable, ['/about']);
  assert.ok(data.doctor.advice.length);
  assert.equal(read('.route-impact/checkpoints/base/meta.json'), saved);
  assert.equal(read('.route-impact/diff.json'), 'previous report');
  write('build.mjs', read('build.mjs').replace('about/index.html', 'extra.txt'));
  const other = await doctor(root, { build: 'node build.mjs' });
  assert.equal(other.doctor.stable, false);
  assert.deepEqual(other.doctor.unstable, []);
  assert.equal(other.diff.unattributed[0]?.file, 'extra.txt');
});

it('groups shared source modules across different Next.js chunks and prioritizes unexpected routes', () => {
  const root = 'fixtures/builds/next-turbopack/';
  const diff = compareBuilds(root + 'base', root + 'price');
  const first = explainDiff(diff, verifyDiff(diff, { expect: ['/checkout'] }))[0]!;
  assert.equal(first.kind, 'shared-source');
  assert.deepEqual(first.sources, ['components/Price.js']);
  assert.deepEqual(first.routes, ['/checkout', '/shop']);
  assert.deepEqual(first.unexpected, ['/shop']);
  assert.equal(first.files.length, 2);
});

it('doctor includes site assets in a folder named cache and ignores old CLI state at the project root', (t) => {
  const { root, run, write } = project(t);
  fs.mkdirSync(path.join(root, 'cache'));
  write('cache/index.html', '<p>Cache page</p>');
  fs.mkdirSync(path.join(root, '.route-impact'));
  write('.route-impact/diff.json', '{}');
  const result = run('doctor', '--output', '.', '--build', 'node -e "void 0"', '--format', 'json');
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.ok(JSON.parse(result.stdout).routes.some((r: { route: string }) => r.route === '/cache'));
});

it('action outputs keep indeterminate routes separate and expose the verification verdict', (t) => {
  const { root, write, read } = project(t);
  const input = {
    summary: { changed: ['/a'], added: ['/new'], removed: ['/old'], indeterminate: ['/maybe'] },
    styles: { different: ['/a', '/b'] },
    verify: { ok: false },
  };
  write('report.json', JSON.stringify(input));
  const result = spawnSync(process.execPath, [path.resolve('action/outputs.mjs'), 'report.json'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, GITHUB_OUTPUT: path.join(root, 'outputs') },
  });
  assert.equal(result.status, 0, result.stderr);
  const outputs = Object.fromEntries(
    read('outputs')
      .trim()
      .split('\n')
      .map((line) => line.split('=')),
  );
  assert.equal(outputs.verdict, 'failed');
  assert.deepEqual(JSON.parse(outputs.changed), ['/a', '/b', '/new', '/old']);
  assert.deepEqual(JSON.parse(outputs.indeterminate), ['/maybe']);
});
