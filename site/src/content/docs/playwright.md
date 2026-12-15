---
title: Playwright
description: Record the routes visited by Playwright tests, preview which tests a build change affects, and run those tests in CI.
order: 9
updated: 2026-12-15
---

If shared price code changes on `/checkout` and `/shop`, route-impact can run the Playwright tests that visit either page and skip tests that only visit `/about`. Selection works per test and project, including tests in the same file.

## Set up the fixture

Use `@playwright/test` 1.56 or newer. In your specs or shared fixture file, change the import of `test`. You can keep extending it with `test.extend()`.

```ts
import { test, expect } from 'route-impact/playwright';

test('checkout total', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page.getByText('Total')).toBeVisible();
});
```

Keep your Playwright `baseURL` and `webServer` setup. The fixture records only during `playwright index`. Normal Playwright runs use the original fixtures.

## Record a full run on main

```bash
npm run build
npx route-impact playwright index --build .next
```

Replace `.next` with the output folder for your app. Playwright must test the same version. The command reads the build to learn the routes and runs the suite with a recording reporter. After a successful run it writes `.route-impact/playwright.json`. Save the map as a CI artifact for the corresponding base commit. Refresh it on each full run.

The fixture watches top-level navigations in the standard Playwright context, including new tabs and client-side URL changes. It drops origins, query strings and fragments. A visit to `/orders/42` maps to `/orders/[id]`. Use `--base-path /app` for a site mounted under `/app`. Unmatched paths can contain real identifiers, so treat the artifact as test data.

## Preview and run on a branch

Restore the base map, then create a fresh diff. Use a local reference for the same base commit.

```bash
npx route-impact diff --base origin/main
npx route-impact playwright select --format json -- --project=chromium
npx route-impact playwright run -- --project=chromium
```

Both commands discover tests with `playwright test --list`. Pass the same project or grep filters after `--` to preview the exact selection. The text preview explains each decision.

```text
route-impact: selected 2 of 3 Playwright tests
  run   [chromium] › store.spec.ts › total — visits changed view /checkout
  run   [chromium] › store.spec.ts › products — visits changed view /shop
  skip  [chromium] › store.spec.ts › about — route-impact: visits only unchanged views (/about)
```

In CI you can reuse the [GitHub Action](/docs/ci) report. This step assumes the map was restored to `.route-impact/playwright.json` and the browser is installed.

```yaml
- name: Run affected Playwright tests
  env:
    REPORT: ${{ steps.impact.outputs.report }}
    BASE: ${{ github.event.pull_request.base.sha }}
  run: |
    git diff --name-only "$BASE" HEAD > changed-files.txt
    npx route-impact playwright run --diff "$REPORT" --changed-files changed-files.txt
```

## When tests stay in the run

- Missing map or diff, changed Playwright config, or changed build files outside any route keep the whole suite. `--changed-files` also catches lockfile changes.
- New or edited specs, incomplete recordings, unrecognized paths, tests without recorded routes, and project dependencies stay in the run. A changed, added, removed or indeterminate route keeps its tests. Computed style differences count alongside file changes.
- Use `{ tag: '@route:*' }` to always run a test, or `{ tag: '@route:/cart' }` for an additional dependency. Tag dependent serial groups with `@route:*`.
- Selection cannot infer every runtime dependency. Use a full `npx playwright test` for changes to external APIs, test helpers, feature flags or data that the build misses. Manually created browser contexts and iframes are outside the fixture's coverage. Keep a regular full run.

`run` uses Playwright's `--test-list-invert` to exclude unchanged tests. It returns success without starting a test run if the selection is empty. Playwright failures propagate. Invalid input returns `2`. See the [command reference](/docs/commands) for all flags.
