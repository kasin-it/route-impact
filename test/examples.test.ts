// The examples in examples/* must stay runnable: same demo script everywhere,
// and every scenario's edit must still apply to the current sources.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const root = new URL('../examples/', import.meta.url).pathname;
const examples = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(root, e.name, 'route-impact.demo.json')))
  .map((e) => e.name);

describe('examples', () => {
  it('has one example per supported framework', () => {
    assert.deepEqual(examples.sort(), [
      'angular',
      'astro',
      'nextjs',
      'nuxt',
      'react-router',
      'static-html',
      'sveltekit',
    ]);
  });

  it('uses the same demo.mjs in every example', () => {
    const [first, ...rest] = examples.map((e) => fs.readFileSync(path.join(root, e, 'demo.mjs'), 'utf8'));
    for (const [i, text] of rest.entries())
      assert.equal(text, first, `${examples[i + 1]}/demo.mjs differs from ${examples[0]}/demo.mjs`);
  });

  for (const name of examples) {
    it(`${name}: scenario edits apply and the package links route-impact`, () => {
      const dir = path.join(root, name);
      const config = JSON.parse(fs.readFileSync(path.join(dir, 'route-impact.demo.json'), 'utf8'));
      assert.deepEqual(Object.keys(config.scenarios), ['checkout', 'price', 'css']);
      for (const [scenario, s] of Object.entries<any>(config.scenarios)) {
        for (const e of s.edits) {
          const text = fs.readFileSync(path.join(dir, e.file), 'utf8');
          assert.equal(
            text.split(e.find).length,
            2,
            `${name}/${scenario}: ${e.file} should contain ${JSON.stringify(e.find)} once`,
          );
        }
      }
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      assert.equal(pkg.devDependencies?.['route-impact'], 'file:../..');
      assert.equal(pkg.scripts?.demo, 'node demo.mjs');
    });
  }
});
