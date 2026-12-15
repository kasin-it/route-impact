import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { emptyModel } from '../src/adapters/common.ts';
import { diffBuilds } from '../src/diff.ts';
import { moduleRegions, normalizeBuild } from '../src/normalize.ts';
import type { BuildModel } from '../src/types.ts';

function build(files: Record<string, string>, routes: BuildModel['routes'] = []): BuildModel {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-norm-'));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  const m = emptyModel('test', dir);
  m.routes = routes;
  return m;
}

it('hash cascades disappear: references to renamed chunks normalize to the same content', () => {
  const a = normalizeBuild(
    build({
      'assets/app-AAAA1111.js': 'import "./page-BBBB2222.js"; const k = "_page-BBBB2222.js";',
      'assets/page-BBBB2222.js': 'x',
    }),
  );
  const b = normalizeBuild(
    build({
      'assets/app-CCCC3333.js': 'import "./page-DDDD4444.js"; const k = "_page-DDDD4444.js";',
      'assets/page-DDDD4444.js': 'x',
    }),
  );
  assert.equal(a.byId.get('assets/app-[hash].js')!.hash, b.byId.get('assets/app-[hash].js')!.hash);
  assert.equal(a.byId.get('assets/page-[hash].js')!.hash, b.byId.get('assets/page-[hash].js')!.hash);
});

it('volatile tokens and patterns are neutralized', () => {
  const ma = build({ 'index.html': '<p>build abc123def at 1797246512995</p>' });
  const mb = build({ 'index.html': '<p>build zzz999yyy at 1797246599999</p>' });
  ma.volatileTokens.push('abc123def');
  mb.volatileTokens.push('zzz999yyy');
  for (const m of [ma, mb]) m.volatilePatterns.push({ pattern: /\b17\d{11}\b/g, replacement: 'T' });
  assert.equal(normalizeBuild(ma).files.get('index.html')!.hash, normalizeBuild(mb).files.get('index.html')!.hash);
});

it('subresource-integrity values do not count as a change', () => {
  const sri = (seed: string) => `sha384-${Buffer.from(seed.repeat(48).slice(0, 48)).toString('base64')}`;
  const page = (name: string, seed: string) => `<script src="/assets/${name}" integrity="${sri(seed)}"></script>`;
  const a = normalizeBuild(build({ 'index.html': page('app-AAAA1111.js', 'a'), 'assets/app-AAAA1111.js': 'x' }));
  const b = normalizeBuild(build({ 'index.html': page('app-CCCC3333.js', 'b'), 'assets/app-CCCC3333.js': 'x' }));
  assert.equal(a.files.get('index.html')!.hash, b.files.get('index.html')!.hash);
});

it('anonymous (hash-only) chunks are paired when a route swaps exactly one', () => {
  const route = (files: string[]) => [
    { route: '/x', kind: 'page' as const, assets: files.map((file) => ({ file, role: 'client' as const })) },
  ];
  const a = build(
    { 'c/0aaaa1111bbbb.js': 'one', 'c/0cccc2222dddd.js': 'two' },
    route(['c/0aaaa1111bbbb.js', 'c/0cccc2222dddd.js']),
  );
  const b = build(
    { 'c/0aaaa1111bbbb.js': 'one', 'c/0eeee3333ffff.js': 'TWO' },
    route(['c/0aaaa1111bbbb.js', 'c/0eeee3333ffff.js']),
  );
  const d = diffBuilds(a, b);
  assert.deepEqual(d.summary.changed, ['/x']);
  assert.equal(d.routes[0]!.changes.length, 1);
  assert.equal(d.routes[0]!.changes[0]!.change, 'modified');
});

it('splits non-minified bundles into per-module blocks', () => {
  const rolldown = '//#region app/a.js\nconst a = 1;\n//#endregion\n//#region app/b.js\nconst b = 2;\n//#endregion\n';
  assert.deepEqual([...moduleRegions(rolldown).keys()], ['app/a.js', 'app/b.js']);
  const esbuild = '// app/a.js\nconst a = 1;\n// \0virtual:manifest\nconst m = {};\n// app/b.jsx\nconst b = 2;\n';
  assert.deepEqual([...moduleRegions(esbuild).keys()], ['app/a.js', '\0virtual:manifest', 'app/b.jsx']);
});
