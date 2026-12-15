import { staticRoot } from '../src/styles/index.ts';
import { loadBuild } from '../src/index.ts';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { emptyModel } from '../src/adapters/common.ts';
import { verifyBuilds } from '../src/index.ts';
import {
  compareSnapshots,
  compareStyleSets,
  findBrowser,
  loadStyleSet,
  styleHashes,
  pagesToVisit,
  type StyleSet,
  type StyleSnapshot,
} from '../src/styles/index.ts';
import type { DiffResult } from '../src/types.ts';
import { verifyDiff } from '../src/verify.ts';

const props = ['color', 'display', 'width'];
const snap = (
  elements: Record<string, Record<string, string>>,
  base = ['rgb(0, 0, 0)', 'block', 'auto'],
): StyleSnapshot => ({
  status: 200,
  props,
  base,
  elements: Object.entries(elements).map(([path, own]) => [
    path,
    Object.entries(own).flatMap(([p, v]) => [props.indexOf(p), v]),
  ]),
});
const set = (pages: Record<string, StyleSnapshot>, browser = 'Chrome/1'): StyleSet => ({
  schema: 'route-impact/styles-1',
  browser,
  viewport: { width: 1280, height: 800 },
  capturedAt: '2026-12-14T00:00:00.000Z',
  pages: Object.fromEntries(
    Object.entries(pages).map(([page, snapshot]) => [
      page,
      { route: page.startsWith('/blog/') ? '/blog/[slug]' : page, snapshot },
    ]),
  ),
  skipped: {},
});

it('finds the element and property that differ, causes before derived sizes', () => {
  const before = snap({ html: {}, 'html>body:1': {}, 'html>body:1>h1:1': { color: 'rgb(255, 0, 0)', width: '100px' } });
  const after = snap({ html: {}, 'html>body:1': {}, 'html>body:1>h1:1': { color: 'rgb(0, 0, 255)', width: '120px' } });
  const d = compareSnapshots('/', '/', before, after);
  assert.equal(d.status, 'different');
  assert.equal(d.changedElements, 1);
  assert.deepEqual(
    d.changes.map((c) => c.property),
    ['color', 'width'],
  );
  assert.deepEqual(d.changes[0], {
    element: 'html>body:1>h1:1',
    property: 'color',
    before: 'rgb(255, 0, 0)',
    after: 'rgb(0, 0, 255)',
  });
});

it('a different page-wide value shows on every element that does not override it', () => {
  const elements = { html: {}, 'html>body:1': { display: 'flex' } };
  const d = compareSnapshots('/', '/', snap(elements), snap(elements, ['rgb(0, 0, 0)', 'grid', 'auto']));
  assert.equal(d.changedElements, 1);
  assert.equal(compareSnapshots('/', '/', snap(elements), snap(elements)).status, 'same');
});

it('added and removed elements count as a difference', () => {
  const d = compareSnapshots('/', '/', snap({ html: {} }), snap({ html: {}, 'html>body:1': {} }));
  assert.equal(d.status, 'different');
  assert.equal(d.addedElements, 1);
});

it('matching error pages and truncated captures cannot confirm identical styles', () => {
  const error = { ...snap({ html: {} }), status: 500 };
  const partial = { ...snap({ html: {} }), truncated: true };
  const captures = set({ '/error': error, '/large': partial });
  const result = compareStyleSets(captures, captures);
  assert.deepEqual(styleHashes(captures), {});
  assert.deepEqual(result.same, []);
  assert.deepEqual(result.unknown, ['/error', '/large']);
  assert.match(result.notes.join(' '), /HTTP 500/);
  assert.match(result.notes.join(' '), /limit/);
});

it('pages are summed up per route', () => {
  const same = snap({ html: {} });
  const other = snap({ html: { color: 'red' } });
  const r = compareStyleSets(
    set({ '/': same, '/blog/a': same, '/blog/b': same, '/gone': same }),
    set({ '/': same, '/blog/a': same, '/blog/b': other }, 'Chrome/2'),
  );
  assert.deepEqual(r.different, ['/blog/[slug]']);
  assert.deepEqual(r.same, ['/']);
  assert.deepEqual(r.unknown, ['/gone']);
  assert.match(r.notes.join('\n'), /different browsers/);
});

it('static routes are opened as they are, dynamic ones need an address', () => {
  const m = emptyModel('test', '.');
  m.routes = [
    { route: '/', kind: 'page', assets: [] },
    { route: '/feed.xml', kind: 'page', assets: [] },
    { route: '/api/x', kind: 'api', assets: [] },
    {
      route: '/blog/[slug]',
      kind: 'page',
      assets: ['/blog/c', '/blog/a', '/blog/b', '/blog/d'].map((page) => ({
        file: `${page}.html`,
        role: 'prerender' as const,
        page,
      })),
    },
    { route: '/shop/[id]', kind: 'page', assets: [] },
    { route: '/user/[name]', kind: 'page', assets: [] },
  ];
  const { pages, skipped } = pagesToVisit(m, { pages: { '/user/[name]': ['/user/ada'] } });
  assert.deepEqual(
    pages.map((p) => p.page),
    ['/', '/blog/a', '/blog/b', '/blog/c', '/user/ada'],
  );
  assert.deepEqual(Object.keys(skipped), ['/shop/[id]']);
});

it('verify: styles can count as well as files, or instead of them', () => {
  const route = (name: string, status: 'changed' | 'unchanged', styles: 'same' | 'different' | 'unknown') => ({
    route: name,
    status,
    reasons: [],
    changes: [],
    styles,
  });
  const diff = {
    routes: [
      route('/a', 'changed', 'same'),
      route('/b', 'unchanged', 'different'),
      route('/c', 'changed', 'unknown'),
      route('/d', 'unchanged', 'same'),
    ],
    unattributed: [],
    styles: { pages: [], different: ['/b'], same: ['/a', '/d'], unknown: ['/c'], notes: [] },
  } as unknown as DiffResult;
  const unexpected = (styles?: 'also' | 'only') =>
    verifyDiff(diff, { expect: ['/x'], styles }).unexpected.map((r) => r.route);
  assert.deepEqual(unexpected(), ['/a', '/c']);
  assert.deepEqual(unexpected('also'), ['/a', '/b', '/c']);
  // Identical styles clear /a; /c could not be read, so its files decide.
  assert.deepEqual(unexpected('only'), ['/b', '/c']);
  const expected = { expect: ['/a', '/b', '/c'], requireChange: true };
  assert.deepEqual(verifyDiff(diff, { ...expected, styles: 'also' }).unchangedExpected, []);
  const only = verifyDiff(diff, { ...expected, styles: 'only' });
  assert.equal(only.ok, false);
  assert.deepEqual(only.unchangedExpected, ['/a']);
});

it('the SDK verifies a style change even when both builds have identical files', () => {
  const dir = 'fixtures/builds/static-html/base';
  const base = set({ '/shop': snap({ html: {} }) });
  const head = set({ '/shop': snap({ html: { color: 'green' } }) });
  const options = { styles: 'only' as const, styleSets: { base, head }, requireChange: true };
  const result = verifyBuilds(dir, dir, { ...options, expect: ['/shop'] });
  assert.deepEqual(result.diff.summary.changed, []);
  assert.deepEqual(result.diff.styles?.different, ['/shop']);
  const shop = result.diff.routes.find((r) => r.route === '/shop')!;
  assert.ok(shop.baseHash && shop.baseHash === shop.headHash);
  assert.ok(shop.baseStyleHash && shop.headStyleHash && shop.baseStyleHash !== shop.headStyleHash);
  assert.ok(result.verify.ok);
  assert.equal(verifyBuilds(dir, dir, { ...options, expect: ['/about'] }).verify.unexpected[0]?.route, '/shop');
  assert.throws(() => verifyBuilds(dir, dir, { expect: ['/shop'], styles: 'only' }), /needs computed styles/);
});

it('saved checkpoints ignore the temporary server port but preserve CSS asset paths', { skip: !findBrowser() }, (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-styles-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const run = (...args: string[]) => {
    const res = spawnSync(process.execPath, [path.resolve('src/cli.ts'), ...args], { cwd, encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr + res.stdout);
    return res.stdout;
  };
  const dir = path.join(cwd, 'dist');
  fs.mkdirSync(dir);
  const write = (icon: string) =>
    fs.writeFileSync(path.join(dir, 'index.html'), `<body style="background-image:url(/${icon}.svg)">Hello</body>`);
  for (const icon of ['a', 'b'])
    fs.writeFileSync(path.join(dir, icon + '.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  write('a');
  run('init', '--no-build', '--styles');
  run('save', 'again', '--no-build');
  const same = JSON.parse(run('diff', '--to', 'again', '--styles', '--format', 'json'));
  assert.deepEqual(same.styles.same, ['/']);
  const saved = loadStyleSet(path.join(cwd, '.route-impact/checkpoints/base/styles.json.gz'))!;
  assert.ok(saved.routeHashes?.['/']);
  assert.equal(same.routes[0].baseStyleHash, saved.routeHashes['/']);
  assert.equal(same.routes[0].headStyleHash, same.routes[0].baseStyleHash);
  write('b');
  const changed = JSON.parse(
    run('verify', '--no-build', '--styles-only', '--expect', '/', '--require-change', '--format', 'json'),
  );
  assert.deepEqual(changed.styles.different, ['/']);
  assert.notEqual(changed.routes[0].baseStyleHash, changed.routes[0].headStyleHash);
  assert.equal(changed.styles.pages[0].changes[0].property, 'background-image');
});

it(
  'end to end in a real browser: a script-only change leaves the computed styles alone',
  { skip: findBrowser() ? false : 'no Chrome, Chromium or Edge on this machine' },
  () => {
    const cli = path.resolve('src/cli.ts');
    const run = (head: string, ...flags: string[]) =>
      spawnSync(
        process.execPath,
        [
          cli,
          'verify',
          'fixtures/builds/static-html/base',
          `fixtures/builds/static-html/${head}`,
          '--expect',
          '/about',
          '--format',
          'json',
          ...flags,
        ],
        { encoding: 'utf8' },
      );
    // `price` changes a script that /shop and /checkout load: the files differ, the rendered styles do not.
    const files = run('price');
    assert.equal(files.status, 1, files.stderr);
    const only = run('price', '--styles-only');
    assert.equal(only.status, 0, only.stderr + only.stdout.slice(0, 500));
    const json = JSON.parse(only.stdout) as DiffResult;
    assert.deepEqual(json.summary.changed, ['/checkout', '/shop']);
    assert.deepEqual(json.styles!.different, []);
    assert.equal(json.styles!.same.length, 5);
    const shop = json.routes.find((r) => r.route === '/shop')!;
    assert.notEqual(shop.baseHash, shop.headHash);
    assert.ok(shop.baseStyleHash && shop.baseStyleHash === shop.headStyleHash);
    // `css` changes the global stylesheet: every page renders differently.
    const css = run('css', '--styles-only');
    assert.equal(css.status, 1, css.stderr);
    assert.equal((JSON.parse(css.stdout) as DiffResult).styles!.different.length, 5);
  },
);

it('uses static Angular prerenders and leaves Next error pages out of automatic sampling', () => {
  const angular = loadBuild(path.resolve('fixtures/builds/angular/base'));
  assert.equal(staticRoot(angular)?.spa, false);
  const next = loadBuild(path.resolve('fixtures/builds/next-webpack/base'));
  assert.ok(!pagesToVisit(next).pages.some((p) => p.route === '/404'));
  assert.ok(pagesToVisit(next, { pages: { '/404': ['/404'] } }).pages.some((p) => p.route === '/404'));
});

it('hashes all samples in URL order and never accepts a partial or stale route hash', () => {
  const page = snap({ html: {}, body: { color: 'green' } });
  const a = set({ '/blog/a': page, '/blog/b': page });
  const b = set({ '/blog/b': page, '/blog/a': page });
  b.capturedAt = '2026-12-15T12:00:00Z';
  b.routeHashes = styleHashes(a);
  assert.deepEqual(styleHashes(b), b.routeHashes);
  assert.deepEqual(
    compareStyleSets(a, b).pages.map((p) => p.elements),
    [2, 2],
  );
  b.pages['/blog/b']!.snapshot = snap({ html: {}, body: { color: 'red' } });
  assert.notDeepEqual(styleHashes(b), b.routeHashes);
  assert.deepEqual(compareStyleSets(a, b).different, ['/blog/[slug]']);
  b.pages['/blog/b'] = { route: '/blog/[slug]', error: 'timed out' };
  assert.deepEqual(styleHashes(b), {});
  assert.deepEqual(compareStyleSets(a, b).unknown, ['/blog/[slug]']);
});
