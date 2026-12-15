// End-to-end checks against real production builds in fixtures/builds/<framework>/<variant>.
// The apps are the ones in examples/. Each has /, /about, /checkout, /shop, /shop/cart; a Price component used by
// /checkout and /shop; a global stylesheet. Rebuild them with `npm run fixtures`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compareBuilds, loadBuild, pagesToVisit } from '../src/index.ts';

const root = new URL('../fixtures/builds/', import.meta.url).pathname;
const has = (fw: string) => fs.existsSync(`${root}${fw}/base`);

const ALL_PAGES = ['/', '/about', '/checkout', '/shop', '/shop/cart'];
const cases: Record<string, { framework: string; css: string[] }> = {
  'next-turbopack': {
    framework: 'next',
    css: ['/', '/_not-found', '/about', '/checkout', '/dashboard/[id]', '/shop', '/shop/cart'],
  },
  'next-webpack': {
    framework: 'next',
    css: ['/', '/_not-found', '/about', '/checkout', '/dashboard/[id]', '/shop', '/shop/cart'],
  },
  sveltekit: { framework: 'sveltekit', css: ALL_PAGES },
  'react-router': { framework: 'react-router', css: ALL_PAGES },
  astro: { framework: 'astro', css: ALL_PAGES },
  nuxt: { framework: 'nuxt', css: ALL_PAGES },
  'static-html': { framework: 'static-html', css: ALL_PAGES },
  // The Angular fixture has no "/" route of its own.
  angular: { framework: 'angular', css: ['/about', '/checkout', '/shop', '/shop/cart'] },
};

for (const [fixture, expected] of Object.entries(cases)) {
  describe(fixture, { skip: !has(fixture) && 'fixture not built (npm run fixtures)' }, () => {
    const diff = (variant: string) => compareBuilds(`${root}${fixture}/base`, `${root}${fixture}/${variant}`);

    it('detects the framework', () => {
      assert.equal(diff('rebuild').framework, expected.framework);
    });

    it('reports nothing for a clean rebuild of the same source', () => {
      const d = diff('rebuild');
      assert.deepEqual(d.summary.changed, []);
      for (const r of d.routes) {
        assert.match(r.baseHash!, /^[a-f0-9]{64}$/);
        assert.equal(r.baseHash, r.headHash, r.route);
      }
      assert.deepEqual(d.summary.indeterminate, []);
      assert.deepEqual(d.unattributed, []);
    });

    it('a text change in /checkout changes only /checkout', () => {
      const d = diff('checkout');
      assert.deepEqual(d.summary.changed, ['/checkout']);
      assert.deepEqual(d.summary.indeterminate, []);
      assert.deepEqual(d.unattributed, []);
    });

    it('a change to the shared Price component changes /checkout and /shop', () => {
      const d = diff('price');
      assert.deepEqual(d.summary.changed, ['/checkout', '/shop']);
      assert.deepEqual(d.summary.indeterminate, []);
      // Bundlers differ: some share one Price chunk, others copy it into each page's chunk.
      for (const r of d.routes.filter((x) => x.status === 'changed'))
        assert.ok(r.reasons.length > 0, `${r.route} has reasons`);
    });

    it('a global CSS change changes every page', () => {
      const d = diff('css');
      assert.deepEqual(d.summary.changed, expected.css);
    });

    it("agrees with the framework's own route hashes when present", () => {
      for (const v of ['rebuild', 'checkout', 'price', 'css']) {
        assert.ok(!diff(v).routes.some((r) => r.frameworkCheck === 'disagrees'), v);
      }
    });
  });
}

it(
  'Next.js ties prerendered pages to a dynamic route and makes them available to the browser',
  { skip: !has('next-turbopack') },
  (t) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-next-'));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const build = (variant: string, value: string) => {
      const dir = path.join(tmp, variant);
      fs.cpSync(path.join(root, 'next-turbopack', 'base'), dir, { recursive: true });
      const manifest = path.join(dir, 'prerender-manifest.json');
      const data = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      data.routes['/dashboard/42'] = { srcRoute: '/dashboard/[id]' };
      fs.writeFileSync(manifest, JSON.stringify(data));
      fs.writeFileSync(path.join(dir, 'server/app/dashboard/42.html'), value);
      return dir;
    };
    const before = build('before', '<main>old</main>');
    const after = build('after', '<main>new</main>');
    const diff = compareBuilds(before, after);
    assert.deepEqual(diff.summary.changed, ['/dashboard/[id]']);
    assert.deepEqual(diff.routes.find((r) => r.route === '/dashboard/[id]')?.pages, ['/dashboard/42']);
    assert.deepEqual(diff.unattributed, []);
    assert.ok(
      pagesToVisit(loadBuild(after)).pages.some((p) => p.page === '/dashboard/42' && p.route === '/dashboard/[id]'),
    );
  },
);

it('Angular client-only builds use the browser router for all fixture variants', { skip: !has('angular') }, (t) => {
  // Use only the production browser files, with no server manifest or prerendered pages.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-angular-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const client = (variant: string) => {
    const source = path.join(root, 'angular', variant);
    const dir = path.join(tmp, variant);
    fs.mkdirSync(path.join(dir, 'browser'), { recursive: true });
    for (const file of fs.readdirSync(path.join(source, 'browser'), { withFileTypes: true })) {
      if (!file.isFile()) continue;
      const name = file.name === 'index.csr.html' ? 'index.html' : file.name;
      fs.copyFileSync(path.join(source, 'browser', file.name), path.join(dir, 'browser', name));
    }
    fs.copyFileSync(path.join(source, 'browser-stats.json'), path.join(dir, 'stats.json'));
    fs.writeFileSync(path.join(dir, 'prerendered-routes.json'), '{"routes":{}}');
    return dir;
  };
  const base = client('base');
  for (const [variant, expected] of Object.entries({
    rebuild: [],
    checkout: ['/checkout'],
    price: ['/checkout', '/shop'],
    css: cases.angular!.css,
  })) {
    const diff = compareBuilds(base, client(variant));
    assert.deepEqual(diff.summary.changed, expected, variant);
    assert.deepEqual(diff.summary.indeterminate, [], variant);
    assert.deepEqual(diff.unattributed, [], variant);
  }
});

describe('explanations', { skip: !has('next-turbopack') && 'fixture not built' }, () => {
  it('names the source module that changed inside a server chunk (source maps)', () => {
    const d = compareBuilds(`${root}next-turbopack/base`, `${root}next-turbopack/price`);
    const shop = d.routes.find((r) => r.route === '/shop')!;
    assert.ok(
      shop.changes.some((c) => c.sources?.includes('components/Price.js')),
      JSON.stringify(shop.changes, null, 1),
    );
  });

  it(
    "attributes a change inside React Router's single server bundle via module markers",
    { skip: !has('react-router') },
    () => {
      const d = compareBuilds(`${root}react-router/base`, `${root}react-router/checkout`);
      const checkout = d.routes.find((r) => r.route === '/checkout')!;
      const server = checkout.changes.find((c) => c.file === 'server/index.js');
      assert.equal(server?.attribution, 'region');
      assert.deepEqual(server?.sources, ['app/routes/checkout.jsx']);
    },
  );
});
