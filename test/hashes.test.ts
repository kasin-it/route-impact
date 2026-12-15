import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { emptyModel } from '../src/adapters/common.ts';
import { diffBuilds, loadBuild, normalizeBuild, saveCheckpoint } from '../src/index.ts';
import { normalizeCheckpoint } from '../src/normalize.ts';
import { checkpointBuildDir, checkpointHashesFile } from '../src/project.ts';

it('hashes stable logical names and normalized content independently of asset order and duplicates', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-hashes-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const build = (hash: string, value: string) => {
    const dir = path.join(root, hash);
    fs.mkdirSync(dir);
    const file = 'chunk-' + hash + '.js';
    fs.writeFileSync(path.join(dir, file), value);
    fs.writeFileSync(path.join(dir, 'index.html'), '<script src="/' + file + '"></script>');
    const model = emptyModel('test', dir);
    model.routes = [
      {
        route: '/',
        kind: 'page',
        assets: [
          { file: 'index.html', role: 'page' },
          { file, role: 'client' },
        ],
      },
    ];
    return model;
  };
  const base = build('AAAA1111', 'a');
  const same = build('BBBB2222', 'a');
  const assets = same.routes[0]!.assets;
  assets.reverse();
  assets.push(assets[0]!);
  const changed = build('CCCC3333', 'b');
  assert.deepEqual(normalizeBuild(base).routeHashes, normalizeBuild(same).routeHashes);
  assert.notDeepEqual(normalizeBuild(base).routeHashes, normalizeBuild(changed).routeHashes);
  base.routes.push({ route: '/old', kind: 'page', assets: [] });
  changed.routes.push({ route: '/new', kind: 'page', assets: [] });
  const diff = diffBuilds(base, changed);
  assert.deepEqual(diff.summary, {
    added: ['/new'],
    removed: ['/old'],
    changed: ['/'],
    indeterminate: [],
    unchanged: 0,
  });
  const added = diff.routes.find((r) => r.route === '/new')!;
  const removed = diff.routes.find((r) => r.route === '/old')!;
  assert.ok(added.headHash && !added.baseHash);
  assert.ok(removed.baseHash && !removed.headHash);
});

it('validates checkpoint hashes and falls back for edited builds and missing or corrupt indexes', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-saved-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'dist'));
  fs.writeFileSync(path.join(root, 'dist/index.html'), 'old');
  saveCheckpoint(root, { output: 'dist', default: 'base' }, 'base');
  const index = checkpointHashesFile(root, 'base');
  const model = loadBuild(checkpointBuildDir(root, 'base'));
  const saved = JSON.parse(fs.readFileSync(index, 'utf8'));
  const read = () => normalizeCheckpoint(model, index).routeHashes;
  const original = normalizeBuild(model).routeHashes;
  assert.deepEqual(saved.routes, original);
  assert.deepEqual(read(), original);
  fs.writeFileSync(path.join(model.root, 'index.html'), 'new');
  const updated = normalizeBuild(model).routeHashes;
  assert.notDeepEqual(updated, original);
  assert.deepEqual(read(), updated);
  fs.writeFileSync(path.join(model.root, 'index.html'), 'old');
  saved.routes['/'] = updated['/'];
  fs.writeFileSync(index, JSON.stringify(saved));
  assert.deepEqual(read(), original);
  fs.writeFileSync(index, '{');
  assert.deepEqual(read(), original);
  fs.unlinkSync(index);
  assert.deepEqual(read(), original);
});
