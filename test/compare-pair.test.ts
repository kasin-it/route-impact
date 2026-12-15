import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { emptyModel } from '../src/adapters/common.ts';
import { comparePair } from '../src/compare-pair.ts';
import { diffBuilds } from '../src/diff.ts';
import { normalizeCheckpoint } from '../src/normalize.ts';
import type { RouteAsset } from '../src/types.ts';

it('large comparisons preserve route hashes, attribution and explanations with and without a checkpoint', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-pair-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const build = (side: string, color: string) => {
    const model = emptyModel('test', path.join(root, side));
    fs.mkdirSync(model.root);
    const assets: RouteAsset[] = [];
    const write = (file: string, value: string, role: RouteAsset['role']) => {
      fs.writeFileSync(path.join(model.root, file), value);
      assets.push({ file, role });
    };
    write('styles.css', '.card .title { color: ' + color + ' }', 'css');
    write('app.js', 'const cls = "card"', 'client');
    for (let i = 0; i < 512; i++)
      write(i + '.html', i === 0 ? '<div class="title">' + side + '</div>' : '<div></div>', 'prerender');
    model.routes.push({ route: '/item/[id]', kind: 'page', assets });
    model.routes.push({ route: '/other', kind: 'page', assets: assets.slice(0, 2) });
    return model;
  };
  const base = build('base', 'red');
  const head = build('head', 'green');
  const expected = diffBuilds(base, head);
  assert.deepEqual(expected.summary.changed, ['/item/[id]']);
  const changed = expected.routes.find((r) => r.status === 'changed')!;
  assert.ok(changed.changes.some((c) => c.rules?.includes('.card .title')));
  assert.ok(changed.changes.some((c) => c.sources?.includes('(html) markup')));
  assert.deepEqual(await comparePair(base, head, {}), expected);
  const index = path.join(root, 'hashes.json');
  normalizeCheckpoint(base, index, 'save');
  assert.deepEqual(await comparePair(base, head, {}, { base: index }), expected);
  const missing = { ...base, root: path.join(root, 'missing') };
  await assert.rejects(comparePair(missing, head, {}), /ENOENT/);
  await assert.rejects(comparePair(base, missing, {}), /ENOENT/);
});
