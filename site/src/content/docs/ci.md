---
title: CI
description: Run route-impact on every pull request in GitHub Actions by building the base commit and the pull request and comparing the two build folders.
order: 4
updated: 2026-12-14
---

In CI there is no saved checkpoint, so build both versions in the job and pass the two build folders.

## The steps

1. Check out the base commit of the pull request and build it.
2. Move the build output aside.
3. Check out the pull request and build it in the same folder.
4. Run `route-impact diff` to write a comment, and `route-impact verify` to fail the job.

Build both sides in the same folder with the same Node version, lockfile and environment variables. See [Troubleshooting](/docs/troubleshooting) for why.

## GitHub Actions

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
