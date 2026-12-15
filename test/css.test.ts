import assert from 'node:assert/strict';
import { it } from 'node:test';
import { cssImpact, mentionsName } from '../src/css.ts';

const base = '.flex{display:flex}.p-4{padding:1rem}@media (min-width:64rem){.lg\\:p-6{padding:1.5rem}}';

it('an added utility class reaches only pages that use it', () => {
  const impact = cssImpact(base, base + '.place-items-center{place-items:center}');
  assert.equal(impact.global, false);
  assert.deepEqual(impact.requires, [['place-items-center']]);
});

it('class names are unescaped and rules inside @media are found', () => {
  const impact = cssImpact(base, base.replace('1.5rem', '2rem'));
  assert.deepEqual(impact.requires, [['lg:p-6']]);
  assert.deepEqual(cssImpact(base, base + '.w-\\[32px\\]{width:32px}').requires, [['w-[32px]']]);
});

it('a removed rule and a compound selector', () => {
  const impact = cssImpact(base + '.card .title{color:red}', base);
  assert.deepEqual(impact.requires, [['card', 'title']]);
});

it('attribute selectors need the attribute name and value', () => {
  const impact = cssImpact(base, base + '[lg\\:p~=x4]{padding:1rem}.btn,[data-state=open]{color:red}');
  assert.deepEqual(impact.requires, [['lg:p', 'x4'], ['btn'], ['data-state', 'open']]);
});

it('element selectors, fonts and reordering reach every page', () => {
  assert.equal(cssImpact(base, base + 'h1{margin:0}').global, true);
  assert.equal(cssImpact(base, base + '.a,body{margin:0}').global, true);
  assert.equal(cssImpact(base, base + '@font-face{font-family:X;src:url(x.woff2)}').global, true);
  assert.equal(cssImpact('.a{color:red}.b{color:blue}', '.b{color:blue}.a{color:red}').global, true);
  assert.equal(cssImpact('.x:not(.y){color:red}', '.x:not(.y){color:blue}').global, false);
  assert.equal(cssImpact(':where(.y) p{color:red}', ':where(.y) p{color:blue}').global, true);
});

it('nested rules inherit the names of their parent', () => {
  const a = '.card{color:red;&:hover{color:blue}@media (width>=40rem){padding:1rem}}';
  assert.deepEqual(cssImpact(a, a.replace('blue', 'green')).requires, [['card']]);
  assert.deepEqual(cssImpact(a, a.replace('1rem', '2rem')).requires, [['card']]);
});

it('a changed custom property reaches the rules that read it', () => {
  const a = ':root{--brand:red;--unused:1}.btn{color:var(--brand)}.link{color:blue}';
  const added = cssImpact(a, a.replace('--unused:1', '--unused:1;--new:2'));
  assert.equal(added.global, false);
  assert.deepEqual(added.requires, [['--new']]);
  const changed = cssImpact(a, a.replace('--brand:red', '--brand:green'));
  assert.deepEqual(changed.requires, [['btn'], ['--brand']]);
  // …also through another custom property, and through an element rule (then: every page).
  const chained = ':root{--brand:red;--accent:var(--brand)}.tag{color:var(--accent)}';
  assert.deepEqual(cssImpact(chained, chained.replace('--brand:red', '--brand:green')).requires, [
    ['tag'],
    ['--brand'],
    ['--accent'],
  ]);
  const html = ':root{--font:serif}html{font-family:var(--font)}';
  assert.equal(cssImpact(html, html.replace('serif', 'sans-serif')).global, true);
});

it('keyframes and @property are followed by name', () => {
  const a =
    '@keyframes spin{to{transform:rotate(360deg)}}.animate-spin{animation:spin 1s linear infinite}.x{color:red}';
  assert.deepEqual(cssImpact(a, a.replace('360deg', '180deg')).requires, [['animate-spin'], ['spin']]);
  const p = '.shadow{box-shadow:var(--tw-shadow)}';
  assert.deepEqual(cssImpact(p, p + '@property --tw-ring{syntax:"*";inherits:false}').requires, [['--tw-ring']]);
});

it('identical stylesheets change nothing', () => {
  const impact = cssImpact(base, base);
  assert.equal(impact.global, false);
  assert.deepEqual(impact.requires, []);
});

it('names are matched whole', () => {
  assert.equal(mentionsName('class="flex p-4"', 'p-4'), true);
  assert.equal(mentionsName('class="sm:p-4"', 'p-4'), true);
  assert.equal(mentionsName('class="sm:top-4 p-40"', 'p-4'), false);
  assert.equal(mentionsName('"flex\\np-4"', 'p-4'), true);
  assert.equal(mentionsName('{p:"x3 y1"}', 'x3'), true);
  assert.equal(mentionsName('var x31=1', 'x3'), false);
});

it('a selector added to a list does not touch the others', () => {
  const impact = cssImpact('.grid,[grid~="~"]{display:grid}', '.grid,[grid=""],[grid~="~"]{display:grid}');
  assert.deepEqual(impact.requires, [['grid']]);
  assert.deepEqual(cssImpact('.a,.b{color:red}', '.a,.b,.c{color:red}').requires, [['c']]);
});
