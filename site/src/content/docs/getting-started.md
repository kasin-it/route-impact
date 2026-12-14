---
title: Getting started
description: Install route-impact from npm, set up a project with init, and run the first verify check against a saved build.
order: 1
updated: 2026-12-14
---

This page takes a project from nothing to a passing or failing check.

## Requirements

- Node.js 22.18 or newer.
- A project that builds with one of the [supported frameworks](/docs/frameworks).
- The project must have a `build` script in `package.json`, or you pass the build command yourself.

## Install

Add it to the project as a dev dependency:

```bash
npm install --save-dev route-impact
```

The commands on these pages are written as `route-impact ...`. With a dev dependency, run them as `npx route-impact ...`, or put them in a `package.json` script:

```json
{
  "scripts": {
    "routes:check": "route-impact verify --expect /checkout"
  }
}
```

To install it for every project on the machine, use `npm install --global route-impact`.

## Step 1: set up the project

Run this in the project root, on the branch you want to compare against (usually `main`):

```bash
route-impact init
```

`init` does four things:

1. Runs the build command. By default this is the `build` script from `package.json`, run with the project's package manager.
2. Finds the build output folder (`.next`, `.svelte-kit/output`, `.output`, `build`, `dist`, `out` or `_site`).
3. Creates the `.route-impact/` folder with the settings in `config.json`.
4. Saves a copy of the build as the checkpoint named `base`.

Example output:

```text
Set up route-impact in .route-impact/ (git-ignored).
  framework   react-router, 5 routes
  build       npm run build
  output      build
  checkpoint  "base" · main@d6ec499 · 2026-12-14 14:22
```

Options:

| Flag | Use it when |
| --- | --- |
| `--build "<command>"` | The build command is not `<package manager> run build` |
| `--output <folder>` | The build output is not in one of the usual folders |
| `--no-build` | You have just built and want to save that output as it is |
| `--framework <name>` | Auto-detection picks the wrong framework |

## Step 2: make a change

Switch to your branch and edit the code. Do not build by hand; the next step does it.

```bash
git switch my-branch
```

## Step 3: check which routes changed

Name every route you meant to change with `--expect`:

```bash
route-impact verify --expect /checkout
```

`verify` builds the project, compares the new build with the `base` checkpoint, prints the result and sets the exit code:

- Exit code `0`: only the expected routes changed.
- Exit code `1`: another route changed, or a route's status is `indeterminate`.
- Exit code `2`: wrong usage, or a build or folder could not be read.

To see what changed without checking anything, use `diff`:

```bash
route-impact diff
```

## Next steps

- [Commands](/docs/commands) lists every command and flag.
- [Checkpoints](/docs/checkpoints) explains how to refresh the saved build when `main` moves on.
- [CI](/docs/ci) shows how to run the check on every pull request.
- The [repository](https://github.com/kasin-it/route-impact) has a runnable sample app per framework in `examples/`. Clone it, run `npm install` in the root, then `npm install && npm run demo` in one of the examples.
