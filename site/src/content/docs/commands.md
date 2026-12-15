---
title: Commands
description: Reference for every route-impact command and flag, with exit codes and the text, JSON and Markdown output formats.
order: 2
updated: 2026-12-15
---

All commands are run in the project root unless build folders are passed explicitly.

## Summary

| Command | What it does |
| --- | --- |
| `route-impact doctor` | Build twice to check that the same source produces stable route output |
| `route-impact init` | Sets the project up, builds it and saves the checkpoint `base` |
| `route-impact verify --expect <route>` | Builds, compares with a checkpoint, and fails if other routes changed |
| `route-impact diff` | Builds, compares with a checkpoint, and lists what changed |
| `route-impact save [name]` | Builds and saves a checkpoint |
| `route-impact checkpoints` | Lists saved checkpoints |
| `route-impact remove <name>` | Deletes a checkpoint |
| `route-impact routes [build]` | Lists the routes found in a build |
| `route-impact playwright index\|select\|run` | Records, previews and runs [Playwright](/docs/playwright) tests by route |
| `route-impact e2e index\|select\|run` | Selects end-to-end tests by changed routes. See [e2e integration](/docs/e2e) |

## Three ways to name the builds

**Git revision.** Compare a local branch, tag or commit with the working tree, including uncommitted changes. This requires Git and installed dependencies in the current app. No checkpoint is needed.

```bash
route-impact diff --base main
route-impact verify --base origin/main --expect /checkout --format json
```

The command resolves the exact revision locally, installs dependencies and builds in a temporary Git worktree, then builds your current checkout. It removes the temporary checkout on completion. Fetch the desired revision first if it is absent or out of date. The tool does not fetch or switch branches. Run it only on revisions whose install and build scripts you trust.

In a monorepo, start in the app directory. The baseline uses the corresponding directory in the temporary checkout. It checks for a lockfile from that directory up to the repository root, supporting npm, pnpm, Yarn and Bun. Without a lockfile it uses `npm install` for packages with dependencies. Use `--install` for custom setup. Files outside Git, including local environment files, are absent from the baseline. Use the same environment variables for both builds.

If the bundler embeds absolute paths, builds from separate directories may differ. Use two builds created at the same path or a saved checkpoint for that project.

**Project mode.** After `route-impact init`, `diff` and `verify` take no build folders. They compare a saved checkpoint with the current build.

```bash
route-impact verify --expect /checkout
```

**Two folders.** Pass the old build and the new build. No setup is needed. This is the usual form in CI.

```bash
route-impact verify ../main-build/.next .next --expect /checkout
```

A build is the framework's output folder (`.next`, `.svelte-kit/output`, `.output`, `build`, `dist`, `dist/<app>`) or the project root that contains it.

## doctor

```bash
route-impact doctor [--build "<command>"] [--output <folder>] [--framework <name>] [--styles]
route-impact doctor --format json --out stability.json
```

Runs the build command twice on the current source, snapshots the first build temporarily, and compares the results. It uses existing project settings when available. It leaves the second build in place and preserves saved checkpoints and the last project diff. The build script controls how it handles its own caches. No Git repository is required.

Use `--styles` to capture both runs in a browser. `--serve`, `--url`, `--browser`, `--strict-css`, `--format`, `--out`, `--show-unchanged` and `--no-color` work as for `diff`.

In JSON, inspect `doctor.stable`, `doctor.unstable`, `doctor.indeterminate`, `doctor.uncheckedStyles` and `doctor.advice`. The normal `routes`, `explanations` and `unattributed` fields show the evidence. Differences, unresolved routes, unattributed changes and unchecked routes in a requested style comparison return exit code 1. Review the causes before using the check to block merges.

## init

```bash
route-impact init [--build "<command>"] [--output <folder>] [--framework <name>] [--no-build] [--styles]
```

Creates `.route-impact/`, writes `config.json`, builds, and saves the checkpoint `base`. See [Getting started](/docs/getting-started).

With `--styles` it also opens the built app in a browser and saves the computed styles with the checkpoint. See [Computed styles](/docs/computed-styles).

## verify

```bash
route-impact verify --expect <route> [--expect <route> ...] [options]
route-impact verify <old-build> <new-build> --expect <route> [options]
```

| Flag | Meaning |
| --- | --- |
| `--expect <routes>` | Routes that are allowed to change. Required at least once. Give one route, several separated by commas, or repeat the flag |
| `--allow-indeterminate` | Do not fail on routes with status `indeterminate` |
| `--require-change` | Also fail when an expected route did not change |
| `--fail-on-unattributed` | Also fail when changed files belong to no route, such as middleware or a server entry. These are warnings by default |

Several routes can be listed in one flag or in several. These two commands mean the same:

```bash
route-impact verify --expect /checkout,/cart,/shop
route-impact verify --expect /checkout --expect /cart --expect /shop
```

Do not separate routes with spaces: a second word after `--expect` is read as a build folder.

Each route can take one of three forms:

| Form | Example | Matches |
| --- | --- | --- |
| Exact route | `/checkout` | `/checkout` |
| Glob | `'/shop/*'`, `'/docs/**'` | One level, or any depth |
| Concrete address of a dynamic route | `/blog/hello` | `/blog/[slug]` |

## diff

```bash
route-impact diff [options]
route-impact diff <old-build> <new-build> [options]
```

Lists every route that changed. The exit code is `0` unless the input is invalid.

## Flags shared by verify and diff

| Flag | Meaning |
| --- | --- |
| `--base <git-ref>` | Compare the local revision to the working tree. Incompatible with build folders, `--from`, `--to` and `--no-build` |
| `--install <command>` | With `--base`, override dependency installation in the temporary app folder. Use `--install none` to skip it |
| `--build <command>`, `--output <folder>` | With `--base`, set the build command and relative output folder for both versions |
| `--from <checkpoint>` | Project mode: compare against this checkpoint instead of the default one |
| `--to <checkpoint>` | Project mode: compare up to this checkpoint instead of the current build. Nothing is built |
| `--no-build` | Project mode: use the build output that is already there |
| `--format text\|json\|markdown` | Output format. Default `text` |
| `--out <file>` | Also write the JSON result to a file |
| `--show-unchanged` | List unchanged routes too |
| `--styles` | Also compare computed styles on static pages and sample addresses of dynamic routes. See [Computed styles](/docs/computed-styles) |
| `--styles-only` | Use computed styles for `verify`, falling back to files for unchecked routes. This also applies to `--require-change` |
| `--serve <command>`, `--url <address>`, `--browser <path>` | How to start the built app and which browser to use for `--styles`. Usually not needed |
| `--strict-css` | Count a changed stylesheet for every route that loads it. By default a route is left out when it does not use the rules that changed. See [How it works](/docs/how-it-works#shared-stylesheets) |
| `--framework <name>` | Skip auto-detection: `next`, `sveltekit`, `nuxt`, `react-router`, `angular`, `astro`, `static-html` |
| `--no-color` | Plain output. Colour is also off when `NO_COLOR` is set or output is not a terminal |

In JSON, `summary.changed` always describes the file comparison. With either style flag, `styles.different`, `styles.same` and `styles.unknown` group routes by the browser result. Check `styles.pages` for individual addresses and `verify.ok` for the verdict.

Checkpoint and Git comparisons write the same JSON report to `.route-impact/diff.json`. This lets the test selector use the last comparison. Keep this folder out of version control.

## Route hashes

Each entry in `routes` includes `baseHash` and `headHash` for the normalized files the route loads. Added routes have only `headHash` and removed routes have only `baseHash`. Check `summary.added` and `summary.removed` for their names.

With `--styles` or `--styles-only`, `baseStyleHash` and `headStyleHash` cover the sampled pages for each route. An unchecked, failed or incomplete capture has no hash on that side. A JavaScript edit can change the file hash while leaving the style hash identical.

Matching hashes let route-impact skip detailed comparisons. When hashes differ, use `status` and `styles` for the verdict. A shared bundle or stylesheet can change without affecting every route that loads it.

## Structured explanations

For `--format json` and `--out`, read `explanations` to find evidence shared by several routes. A source map can identify the same module even when a bundler produces separate copies for each page. For example, with `--expect /checkout` a shared price change can produce this entry.

```json
{
  "kind": "shared-source",
  "routes": ["/checkout", "/shop"],
  "unexpected": ["/shop"],
  "sources": ["components/Price.js"],
  "files": ["server/checkout.js", "server/shop.js"],
  "indeterminate": [], "rules": [], "pages": [], "properties": []
}
```

Other kinds include `shared-asset`, `asset`, `prerender`, `computed-style`, `route-added`, `route-removed` and `unattributed`. An asset can include its logical `id`, `role` and `change`. Inspect `routes[].changes` for the underlying evidence. The report lists uncertain attribution separately in `indeterminate`. A shared file may have no identifiable source modules.

For `verify`, read `verify.ok`, `verify.unexpected`, `verify.indeterminate`, `verify.unknownExpected` and `verify.unchangedExpected` before using `verify.messages` for display. An unknown expectation is a warning.

## save, checkpoints, remove

```bash
route-impact save [name] [--no-build] [--default] [--styles | --no-styles]
route-impact checkpoints [--json]
route-impact remove <name>
```

See [Checkpoints](/docs/checkpoints).

## routes

```bash
route-impact routes [build] [--json] [--framework <name>]
```

Lists the routes in a build and how many files of each role they load. Without a build argument, in a project, it reads the current build output. With `--json`, each entry in `routes` includes a normalized file `hash` that matches the corresponding side of a diff.

## e2e

```bash
route-impact e2e index --report <report.json> --build <dir> [--cache dir] [--out file]
route-impact e2e select [--diff file] [--map file] [--list file] [--format text|json|args]
route-impact e2e run [--diff file] [--map file] [-- <runner flags>]
```

`select` and `run` use the installed e2e runner to discover tests. `select --list` accepts the JSON output of `e2e list --reporter json`. Without the runner or a list, `select` previews the tests in the map. Missing diff or map keeps every test. Use `--changed-files` with one project-relative filename per line to check setup, config and lockfile changes. See [e2e integration](/docs/e2e).

## playwright

```bash
route-impact playwright index --build <dir> [--framework <name>] [--base-path /app] [--out file]
route-impact playwright select [--diff file] [--map file] [--changed-files file] [--format text|json]
route-impact playwright run [--diff file] [--map file] [--changed-files file]
```

Import `test` from `route-impact/playwright` before indexing. `index` runs the suite and writes `.route-impact/playwright.json`. `select` and `run` discover the current suite and compare that map with `.route-impact/diff.json`. Supply `--changed-files` with one project-relative path per line to include lockfile and snapshot changes. `select --format json` returns `keep` and `skip` arrays with `id`, `test` and `reason`, plus `runAll` when a fallback applies.

Pass Playwright flags after `--`, for example `-- --project=chromium --workers=2`. List, shard, debug and interactive flags are reserved. Only `run` accepts `--reporter`. Playwright failures return its exit code. See [Playwright](/docs/playwright) for setup and CI.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. For `verify`: only expected routes changed |
| `1` | Verification failed or `doctor` found instability or incomplete coverage |
| `2` | Usage error, unreadable build, unknown checkpoint, or failed build command |

Errors are written to stderr with the prefix `route-impact:`. Build command output also goes to stderr, so stdout holds only the report.

## Output formats

**text** (default):

```text
route-impact · react-router
base: checkpoint "base" · main@d6ec499 · 2026-12-14 14:22
head: build (current build)

  CHANGED    /checkout
               - client chunk changed: client/assets/Price-[hash].js — also used by /shop
  CHANGED    /shop
               - client chunk changed: client/assets/Price-[hash].js — also used by /checkout
  3 route(s) unchanged

Summary: 2 changed, 0 indeterminate, 0 added, 0 removed, 3 unchanged

  unexpected change in /shop: client chunk changed: client/assets/Price-[hash].js — also used by /checkout

✘ verification failed
```

The text report uses `CHANGED`, `MAYBE` (indeterminate), `ADDED` and `REMOVED`. A `STYLES` row means the computed styles changed while the build files stayed the same.

**json**: the full result. The shape is described in [SDK](/docs/sdk). With `verify`, a `verify` object is added:

```json
{
  "schema": "route-impact/diff-1",
  "framework": "react-router",
  "summary": { "changed": ["/checkout", "/shop"], "indeterminate": [], "added": [], "removed": [], "unchanged": 3 },
  "verify": { "ok": false, "unexpected": ["/shop"], "indeterminate": [], "unknownExpected": [], "unchangedExpected": [], "messages": ["unexpected change in /shop: client chunk changed: client/assets/Price-[hash].js"] }
}
```

**markdown**: a summary for a pull request comment.

```bash
route-impact diff --format markdown > route-impact.md
```
