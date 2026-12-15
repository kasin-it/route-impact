---
title: e2e integration
description: Use route-impact with e2e agent tests to run only the tests that visit changed routes, with the selection rules and the commands to run.
order: 8
updated: 2026-12-15
---

For Playwright Test, see the [Playwright integration](/docs/playwright).

[e2e](https://github.com/e2e-inc/e2e) runs agent-driven end-to-end tests. route-impact records which routes each test visits, and on a pull request it skips the tests whose routes did not change.

## Step 1: record which routes each test visits

Do this on a full run, for example nightly or on `main`. Add the reporter to `e2e.config.ts`:

```ts
import { routeIndexReporter } from 'route-impact/e2e';

export default {
  reporters: ['list', routeIndexReporter({ build: '.next' })],
};
```

It writes `.route-impact/test-views.json`. For each test it lists the routes the test visited. The routes come from the paths the test opened, the location of each screen, the navigations the agent made, and the replay recordings in `.e2e/cache`. Addresses are reduced to route patterns, so `/orders/42` is stored as `/orders/[id]`.

You can also build the map after a run:

```bash
route-impact e2e index --report .e2e/report.json --build .next
```

## Step 2: select tests on a pull request

Add the filter to `e2e.config.ts`:

```ts
import { routeImpactFilter } from 'route-impact/e2e';

export default {
  filters: [routeImpactFilter({ diff: '.route-impact/diff.json', map: '.route-impact/test-views.json' })],
};
```

Then compare the builds and run e2e:

```bash
route-impact diff base/.next .next --format json --out .route-impact/diff.json
npx e2e run --changed-since origin/main --strict-cache
```

e2e calls filters only when the run has `--changed-since`.

In a project set up with `route-impact init`, `route-impact diff` already writes `.route-impact/diff.json`.

## Without the filter

Let route-impact choose the tests and start e2e:

```bash
route-impact e2e select    # explain which tests would run and why
route-impact e2e run -- --strict-cache
```

Both read `.route-impact/diff.json` and `.route-impact/test-views.json` by default. Pass `--diff <file>` and `--map <file>` to use other files. Arguments after `--` are passed to `e2e run`.

With `e2e` installed, both commands discover the current tests before selection. This includes specs added after the recorded run. For an offline preview use `e2e list --reporter json > tests.json` and `route-impact e2e select --list tests.json`. Without an installed runner or a list, the preview covers only the saved map.

## Selection rules

A test runs unless route-impact can show it is safe to skip.

| Situation | Decision |
| --- | --- |
| The diff or the map is missing | Run everything |
| A lockfile or `e2e.config.*` changed | Run everything |
| Changed build files belong to no route | Run everything, unless `unattributed: 'ignore'` is set |
| The test file, a setup file or snapshots changed | Run the test |
| The test is not in the map, or did not pass in the recorded run | Run the test |
| The test visits a changed route | Run the test |
| The test visits an indeterminate route | Run the test |
| Every route the test visits is unchanged | Skip the test, with the reason in e2e's report |

## Replay recordings

Under `--strict-cache`, a step whose recording no longer matches the page fails with `REPLAY_STALE`. route-impact lists the tests that have recordings on changed routes and prints the command to record them again locally, for example `npx e2e run tests/checkout.e2e.ts:14` without `--strict-cache`.
