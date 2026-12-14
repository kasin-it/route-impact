// The command line itself, run against the committed fixture builds.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const cli = new URL('../src/cli.ts', import.meta.url).pathname;
const builds = new URL('../fixtures/builds/react-router/', import.meta.url).pathname;
const run = (...args: string[]) => {
  const res = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  return { code: res.status, out: res.stdout, err: res.stderr };
};

// In the "price" build a shared component changed, so /checkout and /shop both changed.
describe('verify --expect', { skip: !fs.existsSync(`${builds}base`) && 'fixture not built' }, () => {
  const price = [`${builds}base`, `${builds}price`];

  it('fails when one of the changed routes is not expected', () => {
    assert.equal(run('verify', ...price, '--expect', '/checkout').code, 1);
  });

  it('takes several routes separated by commas', () => {
    const res = run('verify', ...price, '--expect', '/checkout,/shop');
    assert.equal(res.code, 0, res.out);
    assert.match(res.out, /verified: only \/checkout, \/shop changed/);
  });

  it('takes the flag more than once, and mixes both styles', () => {
    assert.equal(run('verify', ...price, '--expect', '/checkout', '--expect', '/shop').code, 0);
    assert.equal(run('verify', ...price, '--expect', '/checkout, /about', '--expect', '/shop').code, 0);
  });

  it('explains what to do when routes are separated by spaces', () => {
    const res = run('verify', ...price, '--expect', '/checkout', '/shop');
    assert.equal(res.code, 2);
    assert.match(res.err, /separate them with commas/);
  });
});
