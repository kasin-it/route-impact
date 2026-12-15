import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { DiffResult, RouteDiff } from '../src/types.ts';
import { routeMatches, verifyDiff } from '../src/verify.ts';

function diffWith(
  routes: Array<Pick<RouteDiff, 'route' | 'status'>>,
  unattributed: DiffResult['unattributed'] = [],
): DiffResult {
  const full = routes.map((r) => ({ ...r, reasons: [`${r.status} because test`], changes: [] }));
  return {
    schema: 'route-impact/diff-1',
    framework: 'test',
    base: 'a',
    head: 'b',
    routes: full,
    unattributed,
    summary: {
      changed: full.filter((r) => r.status === 'changed').map((r) => r.route),
      indeterminate: full.filter((r) => r.status === 'indeterminate').map((r) => r.route),
      added: [],
      removed: [],
      unchanged: full.filter((r) => r.status === 'unchanged').length,
    },
    notes: [],
  };
}

it('matches exact routes, globs and concrete URLs of dynamic routes', () => {
  assert.ok(routeMatches('/checkout', '/checkout'));
  assert.ok(routeMatches('/shop/*', '/shop/cart'));
  assert.ok(!routeMatches('/shop/*', '/shop/cart/item'));
  assert.ok(routeMatches('/shop/**', '/shop/cart/item'));
  assert.ok(routeMatches('/blog/hello', '/blog/[slug]'));
  assert.ok(routeMatches('/docs/a/b', '/docs/[...rest]'));
  assert.ok(!routeMatches('/blog', '/blog/[slug]'));
  assert.ok(routeMatches('/cart', '/(store)/cart'));
  assert.ok(routeMatches('/cart', '/[[lang]]/cart'));
  assert.ok(routeMatches('/pl/cart', '/[[lang]]/cart'));
  assert.ok(!routeMatches('/pl/en/cart', '/[[lang]]/cart'));
  assert.ok(routeMatches('/docs', '/docs/[[...parts]]'));
  assert.ok(routeMatches('/docs/one/two', '/docs/[...]'));
  assert.ok(!routeMatches('/docs', '/docs/[...parts]'));
});

it('passes when only expected routes changed', () => {
  const r = verifyDiff(
    diffWith([
      { route: '/checkout', status: 'changed' },
      { route: '/about', status: 'unchanged' },
    ]),
    { expect: ['/checkout'] },
  );
  assert.ok(r.ok);
});

it('fails on an unexpected change and names it', () => {
  const r = verifyDiff(
    diffWith([
      { route: '/checkout', status: 'changed' },
      { route: '/shop', status: 'changed' },
    ]),
    { expect: ['/checkout'] },
  );
  assert.ok(!r.ok);
  assert.deepEqual(
    r.unexpected.map((x) => x.route),
    ['/shop'],
  );
});

it('fails on indeterminate routes unless allowed', () => {
  const d = diffWith([
    { route: '/checkout', status: 'changed' },
    { route: '/x', status: 'indeterminate' },
  ]);
  assert.ok(!verifyDiff(d, { expect: ['/checkout'] }).ok);
  assert.ok(verifyDiff(d, { expect: ['/checkout'], allowIndeterminate: true }).ok);
});

it('can require the expected route to change, and flags unknown expectations', () => {
  const d = diffWith([{ route: '/checkout', status: 'unchanged' }]);
  assert.ok(verifyDiff(d, { expect: ['/checkout'] }).ok);
  assert.ok(!verifyDiff(d, { expect: ['/checkout'], requireChange: true }).ok);
  assert.deepEqual(verifyDiff(d, { expect: ['/chekout'] }).unknownExpected, ['/chekout']);
});

it('treats unattributed changes as warnings unless asked to fail', () => {
  const d = diffWith(
    [{ route: '/checkout', status: 'changed' }],
    [{ id: 'server/middleware.js', file: 'server/middleware.js', change: 'modified' }],
  );
  assert.ok(verifyDiff(d, { expect: ['/checkout'] }).ok);
  assert.ok(!verifyDiff(d, { expect: ['/checkout'], failOnUnattributed: true }).ok);
});
