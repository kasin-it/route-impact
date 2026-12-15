import { listCandidates } from '../src/e2e/select.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  buildTestViewMap,
  matchRoute,
  routeImpactFilter,
  routeIndexReporter,
  selectTests,
  selectionArgs,
  urlPath,
  type E2EReport,
} from '../src/e2e/index.ts';
import { compareBuilds, loadBuild } from '../src/index.ts';

const project = new URL('./e2e-project/', import.meta.url).pathname;
const builds = new URL('../fixtures/builds/next-turbopack/', import.meta.url).pathname;
const hasBuilds = fs.existsSync(`${builds}base`);
const report = JSON.parse(fs.readFileSync(`${project}report.json`, 'utf8')) as E2EReport;
const routes = ['/', '/about', '/checkout', '/shop', '/shop/cart', '/dashboard/[id]', '/_not-found'];

describe('test → view map', () => {
  it('reduces URLs to route patterns', () => {
    assert.equal(urlPath('http://localhost:3000/checkout?step=2#x'), '/checkout');
    assert.equal(urlPath('/shop/cart/'), '/shop/cart');
    assert.equal(urlPath('mailto:x@y.z'), undefined);
    assert.equal(matchRoute('/dashboard/42', routes), '/dashboard/[id]');
    assert.equal(matchRoute('/shop', routes), '/shop');
  });

  it('collects app.open paths, screens, navigations and replay recordings', () => {
    const map = buildTestViewMap({ report, routes, projectRoot: project, cacheDir: `${project}.e2e/cache` });
    const pays = map.tests['tests/checkout.e2e.ts::pays']!;
    assert.deepEqual(pays.views, ['/checkout', '/shop/cart']);
    assert.equal(pays.complete, true);
    assert.equal(pays.recordings?.length, 1);
    assert.deepEqual(pays.recordings?.[0]?.views, ['/checkout', '/shop/cart']);
    assert.ok(pays.fileHash?.startsWith('sha256:'));
    assert.deepEqual(map.tests['tests/about.e2e.ts::shows%20about']!.views, ['/about']);
    assert.deepEqual(map.tests['tests/about.e2e.ts::shows%20about']!.unmatched, ['/elsewhere']);
    assert.deepEqual(map.tests['tests/dashboard.e2e.ts::opens%20a%20dashboard']!.views, ['/dashboard/[id]']);
    assert.equal(map.tests['tests/flaky.e2e.ts::fails%20half%20way']!.complete, false);
  });
});

describe('selection', { skip: !hasBuilds && 'fixture not built' }, () => {
  const map = buildTestViewMap({ report, routes, projectRoot: project, cacheDir: `${project}.e2e/cache` });
  const diff = compareBuilds(`${builds}base`, `${builds}checkout`);

  it('keeps tests on changed views, skips the rest, and keeps unknowns', () => {
    const sel = selectTests({ diff, map, projectRoot: project });
    assert.equal(sel.runAll, undefined);
    const kept = Object.fromEntries(sel.keep.map((k) => [k.id, k.reason]));
    assert.match(kept['tests/checkout.e2e.ts::pays']!, /changed view \/checkout/);
    assert.match(kept['tests/flaky.e2e.ts::fails%20half%20way']!, /partial view mapping/);
    assert.match(sel.exclude['tests/about.e2e.ts::shows%20about']!, /only unchanged views \(\/about\)/);
    assert.ok(sel.exclude['tests/dashboard.e2e.ts::opens%20a%20dashboard']);
    assert.equal(sel.relevance['tests/checkout.e2e.ts::pays'], 1);
    assert.deepEqual(
      sel.rerecord.map((r) => r.id),
      ['tests/checkout.e2e.ts::pays'],
    );
    assert.deepEqual(selectionArgs(sel, [], map).sort(), ['tests/checkout.e2e.ts:2', 'tests/flaky.e2e.ts:1']);
  });

  it('runs everything when a lockfile changed or the diff is missing', () => {
    assert.match(selectTests({ diff, map, changedFiles: ['package-lock.json'] }).runAll!, /package-lock/);
    assert.match(selectTests({ diff: undefined, map }).runAll!, /unavailable/);
  });

  it('keeps edited tests, new tests and route:* smoke tests', () => {
    const sel = selectTests({
      diff,
      map,
      changedFiles: ['tests/about.e2e.ts'],
      candidates: [
        { id: 'tests/about.e2e.ts::shows%20about', file: 'tests/about.e2e.ts' },
        { id: 'tests/new.e2e.ts::brand new', file: 'tests/new.e2e.ts' },
        { id: 'tests/dashboard.e2e.ts::opens%20a%20dashboard', file: 'tests/dashboard.e2e.ts', tags: ['route:*'] },
      ],
    });
    assert.deepEqual(Object.keys(sel.exclude), []);
    assert.equal(sel.keep.length, 3);
  });

  it('works as an e2e TestFilter', async () => {
    const filter = routeImpactFilter({ diff: 'diff.json', map: 'map.json' });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-'));
    fs.cpSync(project, tmp, { recursive: true });
    fs.writeFileSync(path.join(tmp, 'diff.json'), JSON.stringify(diff));
    fs.writeFileSync(
      path.join(tmp, 'map.json'),
      JSON.stringify(buildTestViewMap({ report, routes, projectRoot: tmp, cacheDir: path.join(tmp, '.e2e/cache') })),
    );
    const logs: string[] = [];
    const result = await filter.filter(
      Object.keys(map.tests).map((id) => ({ id, file: map.tests[id]!.file, titlePath: [], tags: [] })),
      {
        projectRoot: tmp,
        changes: { base: 'abc', root: tmp, files: ['app/checkout/page.js'] },
        signal: new AbortController().signal,
        log: (l) => logs.push(l),
        redact: (t) => t,
      },
    );
    assert.deepEqual(Object.keys(result.exclude).sort(), [
      'tests/about.e2e.ts::shows%20about',
      'tests/dashboard.e2e.ts::opens%20a%20dashboard',
    ]);
    assert.match(result.note!, /kept 2 of 4 tests/);
    assert.ok(logs.some((l) => l.includes('re-record')));
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('the TestFilter keeps everything when its inputs are missing', async () => {
    const filter = routeImpactFilter({ diff: 'nope.json', map: 'nope.json' });
    const result = await filter.filter([{ id: 'a', file: 'a.e2e.ts', titlePath: [], tags: [] }], {
      projectRoot: project,
      changes: { base: 'x', root: project, files: ['x'] },
      signal: new AbortController().signal,
      log: () => {},
      redact: (t) => t,
    });
    assert.deepEqual(result.exclude, {});
  });

  it('the reporter writes the map at the end of a run', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-'));
    const reporter = routeIndexReporter({ build: `${builds}base`, out: 'out/views.json' });
    const rows = await reporter.onRunFinished!({ report, projectRoot: tmp }, new AbortController().signal);
    const written = JSON.parse(fs.readFileSync(path.join(tmp, 'out/views.json'), 'utf8'));
    assert.deepEqual(
      written.routes,
      loadBuild(`${builds}base`)
        .routes.map((r) => r.route)
        .sort(),
    );
    assert.ok(rows && rows[0]!.text.includes('4 tests indexed'));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

it('matches real e2e list pair IDs to one report ID across targets', () => {
  const pair = { id: 'target-one', file: 'tests/cart.e2e.ts', titlePath: ['cart', "it's 50% off!"] };
  const tests = listCandidates([pair, { ...pair, id: 'target-two' }, { ...pair, kind: 'setup' }]);
  assert.deepEqual(
    tests.map((test) => test.id),
    ['tests/cart.e2e.ts::cart::it%27s%2050%25%20off%21'],
  );
  assert.equal(urlPath('/application/cart', '/app'), '/application/cart');
  assert.equal(urlPath('/app/cart', '/app/'), '/cart');
});

it('retains tests with partial multi-target coverage, stale routes or style-only changes', () => {
  const result = {
    testId: 'cart',
    file: 'cart.ts',
    status: 'passed',
    attempts: [{ steps: [{ api: 'app.open', label: '/about' }] }],
  };
  const map = buildTestViewMap({
    routes,
    report: { run: { results: [result, { ...result, status: 'failed' }, result] } },
  });
  assert.equal(map.tests.cart!.complete, false);
  map.tests.cart!.complete = true;
  const diff = compareBuilds(builds + 'base', builds + 'checkout');
  assert.equal(selectTests({ diff, map }).keep.length, 0);
  diff.routes.find((r) => r.route === '/about')!.styles = 'different';
  assert.equal(selectTests({ diff, map }).keep.length, 1);
  diff.routes = diff.routes.filter((r) => r.route !== '/about');
  assert.equal(selectTests({ diff, map }).keep.length, 1);
});
