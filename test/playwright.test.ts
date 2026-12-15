import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { serveStatic } from '../src/styles/serve.ts';
import { compareBuilds, findBrowser } from '../src/index.ts';
import {
  buildPlaywrightMap,
  selectPlaywrightTests,
  type PlaywrightCase,
  type PlaywrightMap,
  type PlaywrightSuite,
} from '../src/playwright/selection.ts';

const fixtures = path.resolve('fixtures/builds/static-html');
const base = path.join(fixtures, 'base');
const price = compareBuilds(base, path.join(fixtures, 'price'));
const file = 'test/playwright.test.ts';
const example = (id: string, paths: string[]): PlaywrightCase => ({
  id,
  file,
  listFile: 'playwright.test.ts',
  project: '',
  titles: [id],
  tags: [],
  paths,
  complete: true,
});

it('matches mount paths and dynamic routes, retaining uncertain tests, new tests and route tags', () => {
  const tests = [
    example('article', ['/app/blog/42?x=3']),
    example('untouched', ['/app/about/']),
    example('unknown', ['/app/about', '/app/missing']),
    example('outside', ['/app/about', '/application']),
    example('malformed', ['/app/about', '/app/%']),
    example('api', []),
    { ...example('setup', ['/app/about']), required: true },
    { ...example('flaky', ['/app/about']), complete: false },
    { ...example('all', ['/app/about']), tags: ['@route:*'] },
    { ...example('tagged', ['/app/about']), tags: ['@route:/shop'] },
    example('old', ['/app/removed-from-map']),
  ];
  const suite = { tests, sharded: false };
  const diff = structuredClone(price);
  diff.routes.push({ route: '/blog/[id]', status: 'indeterminate', changes: [], reasons: [] });
  const map = buildPlaywrightMap({
    suite,
    routes: [...diff.routes.map((r) => r.route), '/removed-from-map'],
    basePath: '/app/',
  });
  assert.deepEqual(map.tests.article?.views, ['/blog/[id]']);
  tests.push(example('new test', ['/app/about']));
  assert.deepEqual(
    selectPlaywrightTests({ suite, diff, map }).skip.map((t) => t.id),
    ['untouched'],
  );
  diff.routes.find((r) => r.route === '/about')!.styles = 'different';
  assert.equal(selectPlaywrightTests({ suite, diff, map }).skip.length, 0);
});

it('avoids unsafe exclusions for missing inputs, changed tests and configuration, and ambiguous titles', () => {
  const suite: PlaywrightSuite = {
    tests: [
      example('normal', ['/about']),
      example('nested', ['/about']),
      { ...example('child', ['/shop']), titles: ['nested', 'child'] },
      example('a › b', ['/about']),
    ],
    sharded: false,
  };
  const diff = structuredClone(price);
  const map = buildPlaywrightMap({ suite, routes: diff.routes.map((r) => r.route) });
  const select = (changedFiles?: string[]) => selectPlaywrightTests({ suite, diff, map, changedFiles });
  assert.deepEqual(
    select().skip.map((t) => t.id),
    ['normal'],
  );
  assert.ok(selectPlaywrightTests({ suite, diff }).runAll);
  assert.ok(selectPlaywrightTests({ suite, map }).runAll);
  assert.ok(select(['package-lock.json']).runAll);
  assert.equal(select([file]).skip.length, 0);
  assert.equal(select([file + '-snapshots/cart.png']).skip.length, 0);
  assert.ok(selectPlaywrightTests({ suite: { ...suite, configFile: 'new.ts' }, diff, map }).runAll);
  assert.ok(selectPlaywrightTests({ suite: { ...suite, sharded: true }, diff, map }).runAll);
  map.tests.normal!.fileHash = 'old';
  assert.equal(select().skip.length, 0);
  diff.unattributed.push({ id: 'middleware', file: 'middleware.js', change: 'modified' });
  assert.ok(select().runAll);
});

const executablePath = findBrowser();
it(
  'indexes real Chromium navigations and runs only the affected cases in the current Playwright suite',
  { skip: !executablePath && 'no Chromium available' },
  async (t) => {
    fs.mkdirSync('.work', { recursive: true });
    const root = fs.mkdtempSync(path.resolve('.work/playwright-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const write = (name: string, data: string) => fs.writeFileSync(path.join(root, name), data);
    const read = (name: string) => fs.readFileSync(path.join(root, name), 'utf8');
    const cli = (args: string[], status = 0) =>
      new Promise<string>((resolve, reject) => {
        execFile(
          process.execPath,
          [path.resolve('src/cli.ts'), 'playwright', ...args],
          {
            cwd: root,
            encoding: 'utf8',
            timeout: 60000,
          },
          (error, stdout, stderr) => {
            if ((error?.code ?? 0) !== status || error?.killed) reject(new Error(stderr + stdout, { cause: error }));
            else resolve(stdout);
          },
        );
      });
    fs.cpSync('examples/static-html/site', path.join(root, 'site'), { recursive: true });
    fs.copyFileSync('examples/static-html/build.mjs', path.join(root, 'build.mjs'));
    const build = () => execFileSync(process.execPath, ['build.mjs'], { cwd: root });
    build();
    const dist = path.join(root, 'dist');
    const before = path.join(root, 'before');
    fs.renameSync(dist, before);
    const server = await serveStatic(path.join(root, 'site'));
    t.after(() => server.stop());
    fs.mkdirSync(path.join(root, 'tests'));
    write(
      'playwright.config.ts',
      'export default ' +
        JSON.stringify({
          testDir: './tests',
          outputDir: './results',
          workers: 1,
          use: { baseURL: server.url, launchOptions: { executablePath } },
          projects: [{ name: 'desktop' }, { name: 'mobile' }],
        }),
    );
    write(
      'tests/routes.spec.ts',
      `
      import fs from 'node:fs';
      import { test, expect } from '../../../src/playwright/index.ts';
      test.describe('site', () => {
        for (const route of ['shop', 'about', 'checkout']) {
          test(route, async ({ page }, info) => {
            await page.goto('/' + route + '?token=private#section');
            await expect(page.locator('h1')).toHaveText(route, { ignoreCase: true });
            const price = route === 'about' ? '' : await page.locator('[data-price]').first().textContent({ timeout: 5000 });
            await page.evaluate(() => history.pushState({}, '', '/about'));
            fs.appendFileSync('executed', info.project.name + '/' + route + '=' + price + '\\n');
          });
        }
      });
    `,
    );
    await cli(['index', '--build', 'before']);
    assert.match(read('executed'), /checkout=\$49\.990/);
    const raw = read('.route-impact/playwright.json');
    assert.doesNotMatch(raw, /private|127\.0\.0\.1|section/);
    const views = Object.values((JSON.parse(raw) as PlaywrightMap).tests).map((test) => test.views);
    assert.equal(views.length, 6);
    assert.ok(views.some((v) => v.join(',') === '/about,/shop'));
    assert.equal(read('.route-impact/.gitignore').trim(), '*');
    const script = 'site/assets/price.js';
    write(script, read(script).replace('toFixed(3)', 'toFixed(2)'));
    build();
    write('.route-impact/diff.json', JSON.stringify(compareBuilds(before, dist)));
    const { keep, skip } = JSON.parse(await cli(['select', '--format', 'json']));
    assert.equal(keep.length, 4);
    assert.equal(skip.length, 2);
    assert.ok(skip.every((t: { test: string }) => t.test.endsWith(' › about')));
    write('executed', '');
    await cli(['run', '--', '--project=desktop', '--reporter=dot']);
    assert.deepEqual(read('executed').trim().split('\n').sort(), ['desktop/checkout=$49.99', 'desktop/shop=$12.99']);
    write('executed', '');
    write('.route-impact/diff.json', JSON.stringify(compareBuilds(dist, dist)));
    await cli(['run']);
    assert.equal(read('executed'), '');
    write(
      'tests/new.spec.ts',
      "import { test } from '@playwright/test'; test('new', () => { throw Error('intentional'); });",
    );
    assert.match(await cli(['run', '--', '--project=mobile'], 1), /intentional/);
    assert.equal(read('executed'), '');
    write('.route-impact/diff.json', '{}');
    await cli(['run'], 2);
  },
);
