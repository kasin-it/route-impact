---
title: Commands
description: Reference for every route-impact command and flag, with exit codes and the text, JSON and Markdown output formats.
order: 2
updated: 2026-12-14
---

All commands are run in the project root unless build folders are passed explicitly.

## Summary

| Command | What it does |
| --- | --- |
| `route-impact init` | Sets the project up, builds it and saves the checkpoint `base` |
| `route-impact verify --expect <route>` | Builds, compares with a checkpoint, and fails if other routes changed |
| `route-impact diff` | Builds, compares with a checkpoint, and lists what changed |
| `route-impact save [name]` | Builds and saves a checkpoint |
| `route-impact checkpoints` | Lists saved checkpoints |
| `route-impact remove <name>` | Deletes a checkpoint |
| `route-impact routes [build]` | Lists the routes found in a build |
| `route-impact e2e index\|select\|run` | Selects end-to-end tests by changed routes. See [e2e integration](/docs/e2e) |

## Two ways to name the builds

**Project mode.** After `route-impact init`, `diff` and `verify` take no build folders. They compare a saved checkpoint with the current build.

```bash
route-impact verify --expect /checkout
```

**Two folders.** Pass the old build and the new build. No setup is needed. This is the usual form in CI.

```bash
route-impact verify ../main-build/.next .next --expect /checkout
```

A build is the framework's output folder (`.next`, `.svelte-kit/output`, `.output`, `build`, `dist`, `dist/<app>`) or the project root that contains it.

## init

```bash
route-impact init [--build "<command>"] [--output <folder>] [--framework <name>] [--no-build]
```

Creates `.route-impact/`, writes `config.json`, builds, and saves the checkpoint `base`. See [Getting started](/docs/getting-started).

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
| `--from <checkpoint>` | Project mode: compare against this checkpoint instead of the default one |
| `--to <checkpoint>` | Project mode: compare up to this checkpoint instead of the current build. Nothing is built |
| `--no-build` | Project mode: use the build output that is already there |
| `--format text\|json\|markdown` | Output format. Default `text` |
| `--out <file>` | Also write the JSON result to a file |
| `--show-unchanged` | List unchanged routes too |
| `--framework <name>` | Skip auto-detection: `next`, `sveltekit`, `nuxt`, `react-router`, `angular`, `astro`, `static-html` |
| `--no-color` | Plain output. Colour is also off when `NO_COLOR` is set or output is not a terminal |

In project mode the result is always written to `.route-impact/diff.json` as well.

## save, checkpoints, remove

```bash
route-impact save [name] [--no-build] [--default]
route-impact checkpoints [--json]
route-impact remove <name>
```

See [Checkpoints](/docs/checkpoints).

## routes

```bash
route-impact routes [build] [--json] [--framework <name>]
```

Lists the routes in a build and how many files of each role they load. Without a build argument, in a project, it reads the current build output.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. For `verify`: only expected routes changed |
| `1` | `verify` failed: an unexpected or indeterminate route changed |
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

Status labels in text output: `CHANGED`, `MAYBE` (indeterminate), `ADDED`, `REMOVED`.

**json**: the full result. The shape is described in [SDK](/docs/sdk). With `verify`, a `verify` object is added:

```json
{
  "schema": "route-impact/diff-1",
  "framework": "react-router",
  "summary": { "changed": ["/checkout", "/shop"], "indeterminate": [], "added": [], "removed": [], "unchanged": 3 },
  "verify": { "ok": false, "messages": ["unexpected change in /shop: client chunk changed: client/assets/Price-[hash].js"] }
}
```

**markdown**: a summary for a pull request comment.

```bash
route-impact diff --format markdown > route-impact.md
```
