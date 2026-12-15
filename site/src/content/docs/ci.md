---
title: CI
description: Run route-impact on every pull request in GitHub Actions by building the base commit and the pull request and comparing the two build folders.
order: 4
updated: 2026-12-15
---

## Route impact Action

The [reusable Action](https://github.com/kasin-it/route-impact/blob/main/action.yml) builds the pull request base in a temporary checkout. It builds the current checkout once and writes a Markdown job summary on the pull request run. It needs no write token and posts no comments.

```yaml
name: Route impact
on: pull_request
permissions:
  contents: read
jobs:
  impact:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npm ci
      - uses: kasin-it/route-impact@main
        id: impact
```

Use a reviewed commit SHA in place of `@main` to pin the Action. Install the current app dependencies before the comparison. The Action installs its own runtime dependency separately and prepares the base automatically. For a monorepo use `working-directory` to point at the app.

By default, changed routes are advisory. Run `route-impact doctor` first to identify unstable pages. To enforce a specific scope, supply `expect` on the Action step.

```yaml
        with:
          expect: /checkout,/cart
          fail-on-unexpected: 'true'
```

| Input | Meaning |
| --- | --- |
| `base` | Local revision. Defaults to the PR base SHA or `origin/main` outside a PR |
| `working-directory` | App path relative to the checkout, default `.` |
| `install` | Baseline install command. Defaults to lockfile detection, or use `none` |
| `build`, `output` | Build command and relative output folder for both versions |
| `expect` | Comma-separated routes or globs. Leave empty to generate a report only |
| `fail-on-unexpected` | Defaults to `true`. With `false`, a failed verification still produces a failed verdict but the step succeeds. Build and input errors always fail |
| `styles` | `off`, `also` or `only`. Enable only on trusted builds with a compatible browser |

Outputs are `report` (absolute JSON path on the runner), `changed` (JSON array including added, removed and style-changed routes), `indeterminate` (JSON array) and `verdict` (`report`, `passed` or `failed`). Keep the JSON report for [Playwright](/docs/playwright) or the [e2e test selector](/docs/e2e). A missing or unreadable comparison must never mean that no tests need to run.

Use a pull request job with read-only permissions. Install and build commands execute project code. Keep credentials and privileged environments out of untrusted builds. The Action uses Bash and Node 22.18 or newer.

## Manual comparison

You can also build both versions in the same folder and pass the two build directories. This is useful when the bundler writes absolute paths into the output.

## The steps

1. Check out the base commit of the pull request and build it.
2. Move the build output aside.
3. Check out the pull request and build it in the same folder.
4. Run `route-impact diff` to write a comment, and `route-impact verify` to fail the job.

Build both sides in the same folder with the same Node version, lockfile and environment variables. See [Troubleshooting](/docs/troubleshooting) for why.

## Manual GitHub Actions workflow

This example is for a Next.js app, where the output folder is `.next`. Replace `.next` with your framework's output folder.

```yaml
name: route-impact
on: pull_request

jobs:
  route-impact:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Build base
        run: |
          git checkout ${{ github.event.pull_request.base.sha }}
          npm ci
          npm run build
          mv .next "$RUNNER_TEMP/base-build"

      - name: Build pull request
        run: |
          git checkout ${{ github.event.pull_request.head.sha }}
          npm ci
          npm run build

      - name: Report changed routes
        run: |
          npx route-impact diff "$RUNNER_TEMP/base-build" .next --format markdown >> "$GITHUB_STEP_SUMMARY"

      - name: Fail if other routes changed
        run: npx route-impact verify "$RUNNER_TEMP/base-build" .next --expect /checkout
```

The repository has a fuller workflow in `examples/ci/github-actions.yml`. It reads the expected routes from a pull request label such as `routes:/checkout,/cart`.

## Taking expected routes from the pull request

Pass label text through an environment variable, never inline in the script, because label text is user input:

```yaml
      - name: Verify scope
        env:
          LABELS: ${{ join(github.event.pull_request.labels.*.name, ' ') }}
        run: |
          set -f
          ARGS=()
          for label in $LABELS; do
            case "$label" in routes:*) IFS=',' read -ra rs <<< "${label#routes:}"; for r in "${rs[@]}"; do ARGS+=(--expect "$r"); done ;; esac
          done
          npx route-impact verify "$RUNNER_TEMP/base-build" .next "${ARGS[@]}"
```

## Reading the result in a script

Use `--format json` and read `summary` and `verify.ok`:

```bash
npx route-impact verify "$RUNNER_TEMP/base-build" .next --expect /checkout --format json > result.json
node -e "const r = require('./result.json'); console.log(r.summary.changed, r.verify.ok)"
```

Exit code `1` means the check failed; exit code `2` means the command could not run. Treat them differently in scripts.
