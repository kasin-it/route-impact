// Project mode: init, checkpoints, and diff/verify without build folders.
// Runs the real CLI in a temporary copy of the plain HTML example.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  checkpointWarnings,
  detectBuildCommand,
  detectOutput,
  listCheckpoints,
  readCheckpoint,
  readConfig,
} from '../src/project.ts';

const cli = new URL('../src/cli.ts', import.meta.url).pathname;
const example = new URL('../examples/static-html/', import.meta.url).pathname;

let dir: string;

const run = (...args: string[]) => {
  const res = spawnSync(process.execPath, [cli, ...args], { cwd: dir, encoding: 'utf8' });
  return { code: res.status, out: res.stdout, err: res.stderr };
};
const git = (...args: string[]) => {
  const res = spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout.trim();
};
const edit = (file: string, find: string, replace: string) => {
  const p = path.join(dir, file);
  const text = fs.readFileSync(p, 'utf8');
  assert.ok(text.includes(find), `${file} contains ${find}`);
  fs.writeFileSync(p, text.replace(find, replace));
};

describe('project mode', () => {
  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-project-'));
    fs.cpSync(path.join(example, 'site'), path.join(dir, 'site'), { recursive: true });
    fs.copyFileSync(path.join(example, 'build.mjs'), path.join(dir, 'build.mjs'));
    // Calls node directly so the test does not depend on a package manager.
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'shop', private: true, type: 'module', scripts: { build: 'node build.mjs' } }),
    );
    fs.writeFileSync(path.join(dir, '.gitignore'), 'dist/\n');
    git('init', '-q', '-b', 'main');
    git('add', '-A');
    git('commit', '-q', '-m', 'shop');
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('refuses diff and verify before init', () => {
    const res = run('verify', '--expect', '/checkout');
    assert.equal(res.code, 2);
    assert.match(res.err, /route-impact init/);
  });

  it('finds the build script and the output folder', () => {
    assert.equal(detectBuildCommand(dir), 'npm run build');
    spawnSync(process.execPath, ['build.mjs'], { cwd: dir });
    // `site/` holds HTML too, but only the usual output folders are considered.
    assert.deepEqual(detectOutput(dir), { output: 'dist', framework: 'static-html' });
  });

  it('init builds, writes the settings and saves the "base" checkpoint in a self-ignoring folder', () => {
    const res = run('init', '--build', 'node build.mjs');
    assert.equal(res.code, 0, res.err);
    assert.deepEqual(readConfig(dir), {
      build: 'node build.mjs',
      output: 'dist',
      framework: undefined,
      default: 'base',
    });
    const meta = readCheckpoint(dir, 'base')!;
    assert.equal(meta.routes, 5);
    assert.equal(meta.branch, 'main');
    assert.equal(meta.dirty, false);
    assert.ok(fs.existsSync(path.join(dir, '.route-impact/checkpoints/base/build/checkout/index.html')));
    // Nothing shows up in git, and the project's own .gitignore is untouched.
    assert.equal(git('status', '--porcelain'), '');
    assert.equal(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'), 'dist/\n');
  });

  it('verify builds the current code and passes when only the expected page changed', () => {
    git('switch', '-q', '-c', 'fix/copy');
    edit('site/checkout/index.html', 'Checkout now', 'Checkout today');
    const res = run('verify', '--expect', '/checkout');
    assert.equal(res.code, 0, res.out + res.err);
    assert.match(res.out, /verified: only \/checkout changed/);
    assert.match(res.out, /checkpoint "base"/);
    // The comparison is kept for the e2e integration.
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, '.route-impact/diff.json'), 'utf8')).summary.changed, [
      '/checkout',
    ]);
  });

  it('verify fails when a shared file changed too', () => {
    edit('site/assets/price.js', 'toFixed(3)', 'toFixed(2)');
    const res = run('verify', '--expect', '/checkout');
    assert.equal(res.code, 1);
    assert.match(res.out, /unexpected change in \/shop/);
  });

  it('--no-build compares the output that is already there', () => {
    edit('site/about/index.html', 'No framework', 'No frameworks');
    const res = run('diff', '--no-build', '--format', 'json');
    assert.deepEqual(JSON.parse(res.out).summary.changed, ['/checkout', '/shop']);
  });

  it('saves named checkpoints, lists them, and compares any two', () => {
    assert.equal(run('save', 'with-price').code, 0);
    assert.deepEqual(
      listCheckpoints(dir).map((c) => c.name),
      ['base', 'with-price'],
    );
    assert.equal(readCheckpoint(dir, 'with-price')!.dirty, true);

    const list = run('checkpoints');
    assert.match(list.out, /^\* base/m);
    assert.match(list.out, /^  with-price/m);

    // Nothing changed since the checkpoint that was just saved.
    assert.deepEqual(
      JSON.parse(run('diff', '--from', 'with-price', '--no-build', '--format', 'json').out).summary.changed,
      [],
    );
    // Two checkpoints against each other, without building.
    assert.deepEqual(
      JSON.parse(run('diff', '--from', 'base', '--to', 'with-price', '--format', 'json').out).summary.changed,
      ['/about', '/checkout', '/shop'],
    );
  });

  it('save --default switches the checkpoint that diff and verify use', () => {
    assert.equal(run('save', 'with-price', '--no-build', '--default').code, 0);
    assert.equal(readConfig(dir).default, 'with-price');
    assert.deepEqual(JSON.parse(run('diff', '--no-build', '--format', 'json').out).summary.changed, []);
    assert.equal(run('save', 'base', '--no-build', '--default').code, 0);
  });

  it('rejects unknown checkpoints and bad names', () => {
    assert.match(run('diff', '--from', 'nope', '--no-build').err, /no checkpoint "nope"; saved: /);
    assert.match(run('save', '../escape', '--no-build').err, /not a usable checkpoint name/);
    assert.equal(run('remove', 'with-price').code, 0);
    assert.deepEqual(
      listCheckpoints(dir).map((c) => c.name),
      ['base'],
    );
  });

  it('warns when the checkpoint comes from an unrelated history', () => {
    const meta = readCheckpoint(dir, 'base')!;
    git('add', '-A');
    git('commit', '-q', '-m', 'on the branch');
    assert.deepEqual(checkpointWarnings(dir, { ...meta, dirty: false }), []);
    git('checkout', '-q', '--orphan', 'elsewhere');
    git('commit', '-q', '-m', 'unrelated');
    assert.match(checkpointWarnings(dir, { ...meta, dirty: false })[0]!, /not in the history/);
  });
});

it('a plain HTML site at the project root ignores its own checkpoints and dependency files', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-html-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'index.html'), 'Home');
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.writeFileSync(path.join(root, 'node_modules', 'demo.html'), 'Example');
  const cliRun = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
  const init = cliRun('init', '--no-build', '--output', './');
  assert.equal(init.status, 0, init.stderr);
  const check = cliRun('diff', '--no-build', '--format', 'json');
  assert.equal(check.status, 0, check.stderr);
  const result = JSON.parse(check.stdout);
  assert.deepEqual(
    result.routes.map((r: { route: string }) => r.route),
    ['/'],
  );
  assert.equal(result.summary.unchanged, 1);
  assert.deepEqual(result.unattributed, []);
});
