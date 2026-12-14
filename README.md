# route-impact

Compare two production builds of a web app and find out **which routes changed, and why**.

![A terminal session: route-impact catches a change that reached /shop, verifies the fix, then lists the supported frameworks](docs/assets/demo.gif)

Use it to check a pull request: if a change was meant to touch only `/checkout`, `route-impact verify` confirms that no other page's output changed. If another page did change, it names that page and the reason, such as a shared component, a layout or global CSS.

```
$ route-impact verify build-main/.next build-pr/.next --expect /checkout

route-impact · next 16.5.1

  CHANGED    /checkout
               - page code changed: static/chunks/[hash].js (2ooq6bbmub_kn.js)
               - server code changed: server/chunks/ssr/components_[hash]._.js — modules: components/Price.js
               - prerendered output changed: server/app/checkout.html — markup changed
  CHANGED    /shop
               - page code changed: client:components/Price.js
               - server code changed: server/chunks/ssr/components_Price_[hash].js — modules: components/Price.js
               - prerendered output changed: server/app/shop.html — markup changed
  8 route(s) unchanged

  unexpected change in /shop: page code changed: client:components/Price.js

✘ verification failed
```

It also works with [e2e](https://github.com/e2e-inc/e2e) to **run only the agent tests that visit changed pages** (see [e2e integration](#e2e-integration)).

## Supported frameworks

| Framework | Tested with | Reads |
| --- | --- | --- |
| Next.js, Turbopack and webpack, App Router and Pages Router | 16.5 | `.next/` manifests, client reference manifests, `.nft.json` traces, prerendered files. When present, also Next's own per-route hashes (`NEXT_TURBOPACK_WRITE_ROUTES_HASHES_MANIFEST=1`) as a cross-check. |
| SvelteKit | 3.5 | `.svelte-kit/output`: `manifest-full.js`, `server/nodes/*.js`, Vite manifest |
| Nuxt | 4.7 | `.output/`: the server route table and the precomputed client manifest |
| React Router / Remix (framework mode) | 8.5 | `build/client/assets/manifest-*.js` and the server bundle's module markers |
| Astro (static output) | 7.5 | the HTML pages and what they reference |
| Angular (application builder) | 22.3 | `angular-app-manifest.mjs`, and `browser-stats.json` / `server-stats.json` from `--stats-json` |
| Any static site | — | every `.html` file is treated as a route |

Every adapter is tested against real builds of the same small app: a clean rebuild, a change to one page, a change to a shared component, and a change to global CSS. See [`test/fixtures.test.ts`](test/fixtures.test.ts).

## Examples

[`examples/`](examples) has that small app for every framework above. Each one has a demo that builds the app, makes one change, builds again and runs route-impact:

```bash
npm install                         # in this repo: also builds route-impact
cd examples/nextjs                  # or sveltekit, nuxt, react-router, astro, angular, static-html
npm install
npm run demo                        # change /checkout only: verify passes
npm run demo -- price               # change a shared component: verify fails and says why
npm run demo -- css                 # change global CSS: every page changes
```

See [`examples/README.md`](examples/README.md).

## Install

```bash
git clone https://github.com/kasin-it/route-impact.git && cd route-impact
npm install                           # builds dist/ (prepare script)
npm link                              # optional: puts `route-impact` on your PATH
```

route-impact is not published to npm yet. To use it in a project, add `"route-impact": "file:<path to this repo>"` to its devDependencies, as the examples do.

Requires Node 22.18 or newer.

## Quick start in a project

`init` sets a project up once. It builds the app and keeps a copy of that build as the "old version" to compare against.

```bash
git switch main
route-impact init                        # build, and save the checkpoint "base"

git switch my-branch                     # ...make your change...
route-impact verify --expect /checkout   # build again, compare with "base"
```

Everything route-impact keeps lives in one folder, `.route-impact/`. The folder ignores itself, so nothing in it is committed and your `.gitignore` is not touched:

```
.route-impact/
  config.json              build command, output folder, default checkpoint
  checkpoints/base/        a copy of the build, plus when and from which commit it was saved
  diff.json                the last comparison
  test-views.json          the e2e test map (see below)
```

`init` finds the build command from the `build` script in `package.json` and the output folder from the usual places (`.next`, `.svelte-kit/output`, `.output`, `build`, `dist`, `out`, `_site`). Pass `--build "<command>"` or `--output <folder>` to set them yourself, and `--no-build` if you have just built.

### Checkpoints

A checkpoint is a saved copy of the build at one moment. There is one by default, `base`. Save more when you want to compare against other moments:

```bash
route-impact save                    # build, and replace the default checkpoint
route-impact save before-refactor    # build, and save another one
route-impact checkpoints             # list them
route-impact diff --from before-refactor            # that checkpoint against the current build
route-impact diff --from base --to before-refactor  # two checkpoints, no build
route-impact save release-12 --default              # make another checkpoint the default
route-impact remove before-refactor
```

`diff` and `verify` build the app first, so the comparison is never against a stale build. Pass `--no-build` to use the output that is already there.

When main moves on, save `base` again from main (`git switch main && route-impact save`). route-impact warns when the checkpoint's commit is not in the history of what you have checked out.

The settings are per machine because the folder is ignored. In CI, pass the build folders directly, as below.

## CLI with two build folders

No setup is needed when you already have both builds, which is the usual case in CI.

```bash
# What changed between two builds?
route-impact diff <base-build> <head-build>
route-impact diff base/.next head/.next --format markdown > comment.md   # for a PR comment
route-impact diff base/.next head/.next --format json --out diff.json

# Fail CI (exit 1) if anything other than the expected routes changed
route-impact verify base/.next head/.next --expect /checkout --expect '/shop/*'

# What does route-impact see in a build?
route-impact routes .next
route-impact routes          # in a project: its current build
```

A build is the framework's output directory (`.next`, `.svelte-kit/output`, `.output`, `build`, `dist`, `dist/<app>`). You can also pass the project root that contains it. The framework is detected automatically; use `--framework` to choose it yourself.

### `verify` options

| Flag | Meaning |
| --- | --- |
| `--expect <route>` | A route allowed to change. Repeat it for more routes. Accepts globs (`/shop/*`, `/docs/**`) and concrete URLs of dynamic routes (`/blog/hello` matches `/blog/[slug]`). |
| `--allow-indeterminate` | Don't fail on routes whose change can't be ruled out (see below). |
| `--require-change` | Also fail if an expected route didn't change. |
| `--fail-on-unattributed` | Also fail on changed files that belong to no route, such as middleware or the server entry. These are warnings by default. |

Exit codes: `0` passed, `1` verification failed, `2` bad input.

### Route statuses

- **changed**: at least one file the route loads or renders with has different content. Each reason gives the role (page code, layout, client chunk, stylesheet, server code, framework runtime, prerendered output) and the logical file. It also lists any other routes that share the file, and the source modules that changed inside it when markers or source maps show them.
- **unchanged**: every file the route depends on is identical after normalization.
- **indeterminate** (`MAYBE` in the terminal report): a shared bundle changed, and route-impact can't tell whether this route is affected.
- **added** / **removed**: the route exists in only one of the two builds.

## SDK

```ts
import { compareBuilds, verifyBuilds, formatText } from 'route-impact';

const diff = compareBuilds('base/.next', 'head/.next');
console.log(diff.summary.changed);          // ['/checkout', '/shop']
console.log(formatText(diff));

const { verify } = verifyBuilds('base/.next', 'head/.next', { expect: ['/checkout'] });
if (!verify.ok) console.error(verify.messages.join('\n'));
```

The lower-level pieces are exported too:

- `loadBuild(dir)` returns a `BuildModel`: each route and the files it depends on.
- `diffBuilds(baseModel, headModel)` compares two models.
- `adapters` lists the framework adapters.

## How it works

1. **Adapter.** Reads the framework's manifests to list every route and the files it depends on. Each file gets a role: page, layout, shared client chunk, CSS, framework runtime, server code, or prerendered HTML/RSC/payload.
2. **Normalizer.** Gives every file a *logical id* that stays the same across builds: the source module from a manifest, a component name, or the file name with its content hash removed. It then hashes each file's content after replacing every hashed file name, the build id and known per-build noise with tokens. Bundlers rename many files when one module changes (the "hash cascade"), so without this step a one-page change looks like every page changed.
3. **Diff.** Compares, route by route, the normalized hashes of every file the route depends on. Each changed file comes with an explanation:
   - its role
   - which other routes share it
   - the source modules that changed inside it, found from `//#region` or `// path` module markers, or from `sourcesContent` in source maps
   - for HTML, whether the markup, inline styles or inline scripts changed
4. **Shared bundles.** Some frameworks put the server code for every route in one bundle, such as React Router's `server/index.js`. For these, route-impact finds which module blocks changed and maps them back to routes. If it can't, the route is reported as **indeterminate** rather than guessed.

## Getting clean diffs

route-impact removes the known noise, but a fair comparison still needs both builds made the same way:

- **Build both sides with the same toolchain, env and config.** Use the same lockfile, the same `NEXT_PUBLIC_*` / `import.meta.env` values, and the same Node version. Changes to inlined env vars are real changes.
- **Pin the build id where the framework makes one up**, so it stops showing in the notes:
  - Next.js: `generateBuildId`
  - SvelteKit: `version: { name: process.env.GIT_SHA }`
  - Nuxt: `buildId`

  route-impact replaces it either way.
- **Next.js with webpack: build both sides at the same absolute path.** Webpack's module ids include the project path. route-impact warns when the paths differ. Turbopack builds compare cleanly from different directories once `turbopack.root` is the same.
- **Angular: build with `--stats-json`.** It lets route-impact name chunks by their source; without it, a change to one page renames every lazy chunk.
- **Check the baseline once.** Run `route-impact diff` on two builds of the *same* commit. Everything should come out unchanged.

A complete CI example is in [`examples/ci/github-actions.yml`](examples/ci/github-actions.yml).

## e2e integration

[e2e](https://github.com/e2e-inc/e2e) runs agent-driven end-to-end tests. route-impact can work out which tests visit which pages, and then skip the tests whose pages didn't change.

**1. Index on a full run** (nightly, or on `main`). Add the reporter to `e2e.config.ts`:

```ts
import { routeIndexReporter } from 'route-impact/e2e';

export default {
  // ...
  reporters: ['list', routeIndexReporter({ build: '.next' })],
};
```

This writes `.route-impact/test-views.json`. For each test it lists the routes the test visited, taken from `app.open` paths, the location of each screen, the navigations the agent made (including client-side route changes), and the committed replay recordings in `.e2e/cache`. URLs are reduced to route patterns, so `/orders/42` is stored as `/orders/[id]`. You can also build the map afterwards with `route-impact e2e index --report .e2e/report.json --build .next`.

**2. On a pull request**, compare the builds and let the filter leave out tests that only visit unchanged pages:

```ts
import { routeImpactFilter } from 'route-impact/e2e';

export default {
  filters: [routeImpactFilter({ diff: '.route-impact/diff.json', map: '.route-impact/test-views.json' })],
};
```

```bash
route-impact diff base/.next .next --format json --out .route-impact/diff.json
npx e2e run --changed-since origin/main --strict-cache
```

e2e calls filters only when the run has `--changed-since`. If you don't use filters, run the selected tests directly:

```bash
route-impact e2e select --diff .route-impact/diff.json --map .route-impact/test-views.json   # explain the decision
route-impact e2e run    --diff .route-impact/diff.json --map .route-impact/test-views.json -- --strict-cache
```

The selection keeps a test unless it can show the test is safe to skip:

| Situation | Decision |
| --- | --- |
| Diff or map missing | run everything |
| A lockfile or `e2e.config.*` changed | run everything |
| Changed build files that belong to no route (middleware, server entry...) | run everything (or `unattributed: 'ignore'`) |
| Test file, setup file or snapshots changed, or test edited since indexing | keep |
| Test not in the map, or it didn't pass in the indexed run | keep |
| Test tagged `route:*` | keep |
| Test visits a changed route (or a `route:/x` tag names one) | keep, relevance 1 |
| Test visits an indeterminate route | keep, relevance 0.5 |
| Every route the test visits is unchanged | **skip**, with the reason shown in e2e's report |

**Replay recordings.** Under `--strict-cache`, an agent step whose recording no longer matches the page fails with `REPLAY_STALE`. route-impact flags kept tests that have recordings on changed routes and prints the command to re-record them locally (`npx e2e run tests/checkout.e2e.ts:14` without `--strict-cache`). CI can then stay strict. A `REPLAY_STALE` on a route route-impact reported as *unchanged* is worth investigating.

## Limits

- **The build output is what's compared.** Runtime data, request-time env vars, backend responses, and middleware or redirects configured outside the framework don't appear in it. An unchanged build doesn't prove unchanged behavior.
- **Most manifests are framework internals.** Adapters are tested against the versions listed above; a major framework upgrade can need an adapter update.
- **Not yet supported:** Astro server output, Gatsby, TanStack Start, Qwik, SolidStart. For any static export, `static-html` works.
- **Prerendered pages that embed build-time data** change when the data changes. They're reported as prerendered output changes.

## Development

```bash
npm install
npm test               # node --test, runs against the real builds in fixtures/builds
npm run build          # compile to dist/
npm run fixtures       # rebuild fixtures/builds from the apps in examples/ (needs network)
```

The fixtures are the example apps, built five times each: as committed, rebuilt, and with the `checkout`, `price` and `css` edits. `test/examples.test.ts` checks that the examples stay runnable: the same `demo.mjs` everywhere, and every scenario edit still applies.

The demo at the top of this file and the longer launch video are made with Remotion in [`video/`](video). `cd video && npm install && npm run render:header` rebuilds `docs/assets/demo.gif`.

The landing page and the documentation are an Astro site in [`site/`](site). The documentation is written in Markdown in `site/src/content/docs/` and is published for people as HTML and for AI agents as Markdown, with an `llms.txt` index. `npm run audit` in `site/` checks it against Vercel's Agent Readability audit. See [`site/README.md`](site/README.md).

[`AGENTS.md`](AGENTS.md) tells AI agents how to use the tool and how to work in this repository.

Research behind the design: [`docs/research/route-impact-from-build-output.md`](docs/research/route-impact-from-build-output.md) and [`docs/research/e2e-integration.md`](docs/research/e2e-integration.md).
