import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { routes } from './build.mjs';

const styles = process.argv.includes('--styles');
const cli = 'node_modules/route-impact/dist/cli.js';
const cases = [
  ['shared', 'Shared card', routes, 1],
  ['base', 'Undo everything', [], 1],
  ['fixed', 'Homepage only', ['/'], 0],
];
for (const [name, label, expected, status] of cases) {
  const args = ['verify', 'dist/base', 'dist/' + name, '--expect', '/', '--require-change', '--format', 'json'];
  if (styles) args.push('--styles');
  const run = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  if (run.error) throw run.error;
  if (run.status !== 0 && run.status !== 1) throw new Error(run.stderr || 'Could not run route-impact');
  const result = JSON.parse(run.stdout);
  writeFileSync('dist/' + name + '.json', run.stdout);
  console.log(`\n${label} — ${result.verify.ok ? 'PASS' : 'FAIL'} (exit ${run.status})`);
  console.log(
    `  Changed ${result.summary.changed.length} of ${routes.length} pages`,
    result.summary.changed.join('  '),
  );
  console.log('  Unexpected', result.verify.unexpected.join('  ') || 'none');
  if (styles) console.log('  Computed styles changed on', result.styles.different.length, 'pages');
  if (name === 'base') console.log('  The homepage must change too. Undoing the entire patch fails.');
  assert.equal(run.status, status);
  assert.equal(result.verify.ok, status === 0);
  assert.deepEqual(result.summary.changed, expected);
  assert.deepEqual(result.summary.indeterminate, []);
  assert.deepEqual(
    result.verify.unexpected,
    expected.filter((route) => route !== '/'),
  );
  assert.deepEqual(result.verify.unknownExpected, []);
  assert.deepEqual(result.verify.unchangedExpected, name === 'base' ? ['/'] : []);
  if (styles) {
    assert.deepEqual([...result.styles.different].sort(), expected);
    assert.deepEqual(result.styles.unknown, []);
    assert.equal(result.styles.same.length + result.styles.different.length, routes.length);
  }
}
console.log('\nAll three results matched. Edit change.css and run npm run verify to check your own change.');
