// Cases found by running route-impact on real open-source apps.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { attachReferenced, emptyModel } from '../src/adapters/common.ts';
import { loadBuild } from '../src/adapters/index.ts';
import { diffBuilds } from '../src/diff.ts';
import type { BuildModel, RouteAsset } from '../src/types.ts';

function write(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-real-'));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

function model(files: Record<string, string>, routes: Record<string, Array<string | RouteAsset>>): BuildModel {
  const m = emptyModel('test', write(files));
  m.routes = Object.entries(routes).map(([route, assets]) => ({
    route,
    kind: 'page' as const,
    assets: assets.map((a) =>
      typeof a === 'string' ? { file: a, role: a.endsWith('.css') ? ('css' as const) : ('client' as const) } : a,
    ),
  }));
  return m;
}

it('a stylesheet imported as a URL belongs to the routes whose code mentions it', () => {
  const build = (css: string, hash: string) => {
    const m = model(
      {
        'assets/docs-AAAA1111.js': `const href="/assets/docs-${hash}.css";`,
        'assets/home-BBBB2222.js': 'home',
        [`assets/docs-${hash}.css`]: css,
      },
      { '/docs': ['assets/docs-AAAA1111.js'], '/': ['assets/home-BBBB2222.js'] },
    );
    attachReferenced(m);
    return m;
  };
  const d = diffBuilds(build('.note{color:red}', 'CCCC3333'), build('.note{color:blue}', 'DDDD4444'), {
    strictCss: true,
  });
  assert.deepEqual(d.summary.changed, ['/docs']);
  assert.deepEqual(d.unattributed, []);
});

it('one new utility class changes only the routes that use it', () => {
  const build = (extra: string, shop: string) =>
    model(
      {
        'app.css': `.flex{display:flex}.p-4{padding:1rem}${extra}`,
        'shop.js': shop,
        'about.js': 'el.className="flex p-4"',
      },
      { '/shop': ['app.css', 'shop.js'], '/about': ['app.css', 'about.js'] },
    );
  const base = build('', 'el.className="flex"');
  const head = build('.place-items-center{place-items:center}', 'el.className="flex place-items-center"');
  const d = diffBuilds(base, head);
  assert.deepEqual(d.summary.changed, ['/shop']);
  assert.match(d.notes.join('\n'), /1 route that load it do not use the changed rules/);
  assert.deepEqual(diffBuilds(base, head, { strictCss: true }).summary.changed, ['/about', '/shop']);
  // A rule for plain elements reaches every route.
  assert.deepEqual(diffBuilds(base, build('h1{margin:0}', 'el.className="flex"')).summary.changed, ['/about', '/shop']);
});

it('rules that no route mentions count for every route (classes that arrive with data)', () => {
  const build = (css: string) =>
    model(
      {
        'docs.css': css,
        'docs.js': 'el.innerHTML = await fetchMarkdown()',
        'guide.js': 'el.innerHTML = await fetchGuide()',
        'home.js': 'home',
      },
      { '/docs': ['docs.css', 'docs.js'], '/guide': ['docs.css', 'guide.js'], '/': ['home.js'] },
    );
  const d = diffBuilds(build('.availability{margin:0}'), build('.availability{margin:1rem}'));
  assert.deepEqual(d.summary.changed, ['/docs', '/guide']);
  assert.match(d.notes.join('\n'), /no route's files mention the changed rules/);
});

it('prerendered pages of a dynamic route are named in the report', () => {
  const build = (hello: string) =>
    model(
      { 'blog/hello.html': hello, 'blog/world.html': '<p>world</p>', 'page.js': 'x' },
      {
        '/blog/[slug]': [
          'page.js',
          { file: 'blog/hello.html', role: 'prerender', page: '/blog/hello' },
          { file: 'blog/world.html', role: 'prerender', page: '/blog/world' },
        ],
      },
    );
  const d = diffBuilds(build('<p>hello</p>'), build('<p>hello!</p>'));
  assert.deepEqual(d.routes[0]!.pages, ['/blog/hello']);
  assert.match(d.routes[0]!.reasons.join('\n'), /prerendered pages changed \(1 of 2\): \/blog\/hello/);
});

it('Angular: routes of a client-rendered app are read from the router configuration', () => {
  const main = `
    var routes=[{path:"",loadComponent:()=>import("./chunk-HOME1111.js")},
      {path:"login",loadComponent:()=>import("./chunk-AUTH2222.js"),canActivate:[()=>true]},
      {path:"profile",loadChildren:()=>import("./chunk-PROF3333.js")},
      {path:"editor",children:[{path:"",loadComponent:()=>import("./chunk-EDIT4444.js")},{path:":slug",loadComponent:()=>import("./chunk-EDIT4444.js")}]},
      {path:"old",redirectTo:""},{path:"**",component:NotFound}];
    bootstrap(routes);`;
  const dir = write({
    'prerendered-routes.json': '{"routes":{}}',
    'browser/index.html': '<script src="main-MAIN0000.js" type="module"></script>',
    'browser/main-MAIN0000.js': main,
    'browser/chunk-HOME1111.js': 'export default class Home{}',
    'browser/chunk-AUTH2222.js': 'export default class Auth{}',
    'browser/chunk-PROF3333.js': 'export default [{path:":username",loadComponent:()=>import("./chunk-USER5555.js")}];',
    'browser/chunk-USER5555.js': 'export default class User{}',
    'browser/chunk-EDIT4444.js': 'export default class Editor{}',
  });
  const m = loadBuild(dir);
  assert.equal(m.framework, 'angular');
  assert.deepEqual(m.routes.map((r) => r.route).sort(), [
    '/',
    '/[...]',
    '/editor',
    '/editor/[slug]',
    '/login',
    '/profile/[username]',
  ]);
  const files = (route: string) => m.routes.find((r) => r.route === route)!.assets.map((a) => a.file);
  assert.ok(files('/profile/[username]').includes('browser/chunk-PROF3333.js'));
  assert.ok(files('/profile/[username]').includes('browser/chunk-USER5555.js'));
  assert.ok(files('/login').includes('browser/index.html'));
  assert.ok(!files('/login').includes('browser/chunk-HOME1111.js'));
});

it('SvelteKit 2: the version hash in the app global is not a change', () => {
  const app = (hash: string) =>
    write({
      'server/manifest-full.js': 'export const manifest = {};',
      'client/_app/version.json': '{"version":"1700000000000"}',
      'client/_app/immutable/entry/start.AAAA1111.js': `const b=globalThis.__sveltekit_${hash}?.base;`,
      'server/chunks/internal.js': `const options={version_hash:"${hash}"};`,
    });
  const d = diffBuilds(loadBuild(app('tbrkpk')), loadBuild(app('139n1p4')));
  assert.equal(d.framework, 'sveltekit');
  assert.deepEqual(d.unattributed, []);
});

it('reuses shared imports only within a build, including cycles and re-exports', (t) => {
  const dir = write({
    'index.html': '<script type="module" src="./a.js"></script>',
    'shop.html': '<script type="module" src="./b.js"></script>',
    'a.js': 'import "./shared.js"; import("./lazy.js")',
    'b.js': 'import "./shared.js";',
    'shared.js': 'export * from "./old.js";',
    'old.js': 'import "./shared.js";',
    'new.js': 'export default 1;',
    'lazy.js': 'export default 2;',
  });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const before = loadBuild(dir);
  fs.writeFileSync(path.join(dir, 'shared.js'), 'export * from "./new.js";');
  const after = loadBuild(dir);
  for (const route of before.routes) {
    assert.deepEqual(
      route.assets.slice(2).map((a) => a.file),
      ['shared.js', 'old.js'],
    );
  }
  for (const route of after.routes) {
    assert.deepEqual(
      route.assets.slice(2).map((a) => a.file),
      ['shared.js', 'new.js'],
    );
  }
  assert.deepEqual(diffBuilds(before, after).summary.changed, ['/', '/shop']);
});
