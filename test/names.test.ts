import assert from 'node:assert/strict';
import { it } from 'node:test';
import { fileNameSpans, stripHash } from '../src/util/names.ts';

it('strips content hashes from bundler file names', () => {
  const cases: Record<string, string> = {
    'Price-DHd4mJgh.js': 'Price-[hash].js',
    'Price-CiuGhjje.mjs': 'Price-[hash].mjs',
    'entry.client-mHghW1cv.js': 'entry.client-[hash].js',
    'shop-layout-CdT6j-T7.js': 'shop-layout-[hash].js',
    '5.Cmtk145M.js': '5.[hash].js',
    'checkout-styles.BY9AlcfH.mjs': 'checkout-styles.[hash].mjs',
    '0I9hVt0b.js': '[hash].js',
    'DwedN5G-.js': '[hash].js',
    'chunk-3LYUX6sq.js': 'chunk-[hash].js',
    'main-AHYAYG3L.js': 'main-[hash].js',
    'page-a1e7ccb1cccc3e16.js': 'page-[hash].js',
    '[root-of-the-server]__0b7wd0iv33c18._.js': '[root-of-the-server]__[hash]._.js',
    'components_Price_0i4brsqpic7-1.js': 'components_Price_[hash].js',
    'manifest-90bb4e3b.js': 'manifest-[hash].js',
    'styles-24TWWJDQ.css': 'styles-[hash].css',
    'site-ec8ec4a4.css': 'site-[hash].css',
    'app-0f3a9b21.js': 'app-[hash].js',
  };
  for (const [input, out] of Object.entries(cases)) assert.equal(stripHash(input), out, input);
});

it('leaves ordinary names alone', () => {
  for (const name of [
    'Counter.js',
    'checkout.js',
    'index.html',
    'page.js',
    'server.mjs',
    'PriceTag.js',
    'app.css',
    'shop-layout.js',
  ]) {
    assert.equal(stripHash(name), name, name);
  }
});

it('finds the longest bundled name and respects extension boundaries', () => {
  const text = 'a.js.map /[id]~@x-1.js-z.css?x=foo.woff2 .js foo.jsx _a.png! x.jsonx .css.js πapp.mjs';
  const names = (input: string) => [...fileNameSpans(input)].map(([a, b]) => input.slice(a, b));
  assert.deepEqual(names(text), ['a.js.map', '[id]~@x-1.js-z.css', 'foo.woff2', '_a.png', '.css.js', 'app.mjs']);
  const compound = 'chunk' + '.js'.repeat(10000);
  assert.deepEqual(names('x'.repeat(100000) + ' ' + compound), [compound]);
});
