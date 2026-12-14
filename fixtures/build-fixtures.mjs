#!/usr/bin/env node
// Builds the example apps in examples/* into fixtures/builds/<name>/<variant>/.
//
// Variants:
//   base     - the app as committed
//   rebuild  - a second clean build of the same source (determinism check)
//   checkout - text change in the /checkout page only
//   price    - change to the shared Price component (used by /checkout and /shop)
//   css      - change to the global stylesheet
//
// Usage: node fixtures/build-fixtures.mjs [name ...]   (default: all)
// Needs network access for `npm install`. Work happens in a temp dir; only the
// build output is copied back.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const appsDir = path.join(here, '..', 'examples');
const buildsDir = path.join(here, 'builds');
const workRoot = process.env.FIXTURE_WORKDIR || path.join(os.tmpdir(), 'route-impact-fixtures');

const priceEdit = [/toFixed\(\d\)/, 'toFixed(9)'];
const cssEdit = [/margin:\w+/, 'margin:7px'];
const checkoutEdit = [/Checkout now/, 'Checkout today'];

const FIXTURES = {
  'next-turbopack': {
    app: 'nextjs',
    build: 'npx next build',
    env: { NEXT_TURBOPACK_WRITE_ROUTES_HASHES_MANIFEST: '1', NEXT_TELEMETRY_DISABLED: '1' },
    out: '.next',
    exclude: ['cache', 'trace', 'trace-build', 'types'],
    clean: ['.next'],
    edits: {
      checkout: ['app/checkout/page.js', checkoutEdit],
      price: ['components/Price.js', priceEdit],
      css: ['app/globals.css', cssEdit],
    },
  },
  'next-webpack': {
    app: 'nextjs',
    build: 'npx next build --webpack',
    env: { NEXT_TELEMETRY_DISABLED: '1' },
    out: '.next',
    exclude: ['cache', 'trace', 'trace-build', 'types'],
    clean: ['.next'],
    edits: {
      checkout: ['app/checkout/page.js', checkoutEdit],
      price: ['components/Price.js', priceEdit],
      css: ['app/globals.css', cssEdit],
    },
  },
  sveltekit: {
    app: 'sveltekit',
    build: 'npx vite build',
    out: '.svelte-kit/output',
    clean: ['.svelte-kit'],
    edits: {
      checkout: ['src/routes/checkout/+page.svelte', checkoutEdit],
      price: ['src/lib/Price.svelte', priceEdit],
      css: ['src/app.css', cssEdit],
    },
  },
  'react-router': {
    app: 'react-router',
    build: 'npx react-router build',
    out: 'build',
    clean: ['build', '.react-router'],
    edits: {
      checkout: ['app/routes/checkout.jsx', checkoutEdit],
      price: ['app/components/Price.jsx', priceEdit],
      css: ['app/app.css', cssEdit],
    },
  },
  astro: {
    app: 'astro',
    build: 'npx astro build',
    out: 'dist',
    clean: ['dist', '.astro'],
    edits: {
      checkout: ['src/pages/checkout.astro', checkoutEdit],
      price: ['src/components/Price.jsx', priceEdit],
      css: ['src/styles/global.css', cssEdit],
    },
  },
  nuxt: {
    app: 'nuxt',
    build: 'npx nuxt build',
    env: { NUXT_TELEMETRY_DISABLED: '1' },
    out: '.output',
    clean: ['.output', '.nuxt', 'node_modules/.cache'],
    edits: {
      checkout: ['app/pages/checkout.vue', checkoutEdit],
      price: ['app/components/Price.vue', priceEdit],
      css: ['app/assets/main.css', cssEdit],
    },
  },
  'static-html': {
    app: 'static-html',
    build: 'node build.mjs',
    out: 'dist',
    clean: ['dist'],
    edits: {
      checkout: ['site/checkout/index.html', checkoutEdit],
      price: ['site/assets/price.js', priceEdit],
      css: ['site/assets/site.css', cssEdit],
    },
  },
  angular: {
    app: 'angular',
    build: 'npx ng build --stats-json',
    env: { NG_CLI_ANALYTICS: 'false' },
    out: 'dist/web',
    clean: ['dist', '.angular'],
    edits: {
      checkout: ['src/app/checkout/checkout.ts', checkoutEdit],
      price: ['src/app/shared/price.ts', priceEdit],
      css: ['src/styles.css', cssEdit],
    },
  },
};

const VARIANTS = ['base', 'rebuild', 'checkout', 'price', 'css'];

function sh(cmd, cwd, env = {}) {
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, CI: '1', ...env } });
}

function copyDir(src, dst, exclude = []) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (p) => {
      const rel = path.relative(src, p);
      return !exclude.some((e) => rel === e || rel.startsWith(e + path.sep));
    },
  });
}

// Example-only files: the demo, its state, and anything built or installed in place.
const EXAMPLE_ONLY = ['node_modules', '.route-impact', 'demo.mjs', 'route-impact.demo.json', 'README.md'];

/** Copies an example's sources into the work dir, minus the demo and its link to this repo. */
function copySources(src, dst, outputs) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (p) => {
      const rel = path.relative(src, p);
      return ![...EXAMPLE_ONLY, ...outputs].some((e) => rel === e || rel.startsWith(e + path.sep));
    },
  });
  const pkgPath = path.join(dst, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  delete pkg.devDependencies?.['route-impact'];
  delete pkg.scripts?.demo;
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
}

function buildFixture(name) {
  const f = FIXTURES[name];
  if (!f) throw new Error(`unknown fixture ${name}`);
  const work = path.join(workRoot, f.app);
  const pristine = path.join(appsDir, f.app);
  if (!fs.existsSync(path.join(work, 'node_modules'))) {
    fs.rmSync(work, { recursive: true, force: true });
    copySources(pristine, work, f.clean);
    sh('npm install --no-audit --no-fund --loglevel=error', work);
  }
  for (const variant of VARIANTS) {
    // Restore pristine sources (keep node_modules), then apply the variant's edit.
    copySources(pristine, work, f.clean);
    for (const c of f.clean) fs.rmSync(path.join(work, c), { recursive: true, force: true });
    const edit = f.edits[variant];
    if (edit) {
      const [file, [re, to]] = edit;
      const p = path.join(work, file);
      const before = fs.readFileSync(p, 'utf8');
      const after = before.replace(re, to);
      if (after === before) throw new Error(`${name}/${variant}: edit did not apply to ${file}`);
      fs.writeFileSync(p, after);
    }
    console.log(`\n### ${name} / ${variant}`);
    sh(f.build, work, f.env);
    copyDir(path.join(work, f.out), path.join(buildsDir, name, variant), f.exclude);
  }
}

const names = process.argv.slice(2);
for (const n of names.length ? names : Object.keys(FIXTURES)) buildFixture(n);
