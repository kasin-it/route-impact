---
title: route-impact documentation
description: route-impact compares two production builds of a web app and reports which routes changed and why. Start here for setup, commands and integrations.
order: 0
updated: 2026-12-15
---

route-impact compares two production builds of a web app and reports which routes (pages) changed, and why. Its main use is to check a pull request: if a change was meant to touch only `/checkout`, `route-impact verify --expect /checkout` fails when any other route's build output changed.

## What it does

- Reads the build output of a supported framework. The default comparison reads files without running the app.
- Compares an old build with a new build, route by route.
- Reports each route as `changed`, `unchanged`, `indeterminate`, `added` or `removed`, with the file that caused it.
- Exits with code `1` when a route outside the expected set changed, so CI can block the merge.

## Smallest working example

```bash
# once, on the main branch: build and save the old version
route-impact init

# on your branch, after your change: build and compare
route-impact verify --expect /checkout
```

Output when the change stayed on `/checkout`:

```text
  CHANGED    /checkout
               - page code changed: route:routes/checkout
  4 route(s) unchanged

✔ verified: only /checkout changed
```

## Pages

| Page | Read it when you want to |
| --- | --- |
| [Getting started](/docs/getting-started) | Install the tool and run the first check |
| [Commands](/docs/commands) | Look up a command, flag, exit code or output format |
| [Checkpoints](/docs/checkpoints) | Understand the `.route-impact/` folder and saved builds |
| [CI](/docs/ci) | Check every pull request in GitHub Actions |
| [Frameworks](/docs/frameworks) | See which frameworks and versions are supported |
| [How it works](/docs/how-it-works) | Understand how changes are detected and what each status means |
| [Computed styles](/docs/computed-styles) | Compare rendered pages in a browser |
| [Playwright](/docs/playwright) | Preview and run Playwright tests by route |
| [e2e integration](/docs/e2e) | Run only the end-to-end tests that visit changed routes |
| [SDK](/docs/sdk) | Call route-impact from JavaScript or read its JSON output |
| [Troubleshooting](/docs/troubleshooting) | Fix noisy diffs, and see the limits |

## Facts for quick reference

- Package name: `route-impact`. Binary: `route-impact`. Requires Node.js 22.18 or newer.
- Install: `npm install --save-dev route-impact`, then run it as `npx route-impact`. Source: https://github.com/kasin-it/route-impact
- Supported: Next.js, SvelteKit, Nuxt, React Router (framework mode), Astro (static output), Angular, and any folder of static HTML.
- Exit codes: `0` success, `1` verification failed, `2` usage or input error.
- State folder: `.route-impact/` in the project root. It ignores itself in git.
