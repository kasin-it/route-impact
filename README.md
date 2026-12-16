# [route-impact](https://route-impact.vercel.app)

**Git shows which files changed. route-impact shows which pages they affect.**

[Quick start](#quick-start) · [Verify a change](#verify-a-change) · [Select tests](#select-tests) · [Integrations](#integrations) · [Guides and examples](#guides-and-examples)

Your coding agent fixes price formatting on `/checkout`. The test passes. Did `/shop` change too?

route-impact compares two production builds and traces both routes back to the shared `price.js` file.

<a href="https://cdn.jsdelivr.net/gh/kasin-it/route-impact@109247fd5b2999929bbbdd5cb82818954920f3e6/docs/assets/agent-check.mp4">
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="https://raw.githubusercontent.com/kasin-it/route-impact/main/docs/assets/overview.gif">
    <img width="640" src="https://raw.githubusercontent.com/kasin-it/route-impact/main/docs/assets/overview.png" alt="The shared edit changes checkout and shop. The agent moves the fix to checkout.js and passes the same check.">
  </picture>
</a>

[Play the demo with controls (18s)][demo] · [Download MP4](https://raw.githubusercontent.com/kasin-it/route-impact/main/docs/assets/agent-check.mp4)

## Quick start

[Try the shared card example](https://github.com/kasin-it/route-impact/tree/main/examples/card) to see how one CSS edit changes ten pages, then limit it to the homepage.

Run this in your app directory to see what changed since your local `main` branch, including uncommitted edits.

```sh
npx route-impact diff --base main
```

Requires Node.js 22.18+ and installed app dependencies. Use trusted revisions because `--base` runs install and build scripts. To keep the CLI in your project, run `npm install -D route-impact`.

[Supported frameworks][frameworks] include Next.js, SvelteKit, Nuxt, React Router, Astro (static), Angular and plain HTML.

## Verify a change

Tell CI or your coding agent which routes may change.

```sh
npx route-impact verify --base main --expect /checkout
```

Here the check exits with code `1` because `/shop` changed too.

```text
CHANGED    /checkout
CHANGED    /shop

unexpected change in /shop: client chunk changed: assets/price-[hash].js — also used by /checkout
✘ verification failed
```

- **Allow several routes** with `--expect /checkout,/cart` or `--expect '/shop/*'`.
- **Require a change** on the expected route with `--require-change`.
- **Check [computed styles][styles]** with `--styles` to see which pages picked up a CSS change in the browser.

## Select tests

During a full run on `main`, the [Playwright fixture][playwright] records the URLs each test visits. The [e2e reporter][e2e] gets them from the run report and replay recordings. route-impact matches those URLs to routes in the build and saves a map for CI.

On a pull request, restore that map and compare the builds. If `price.js` changed both `/checkout` and `/shop`, here's what Playwright selects.

```text
RUN   checkout total   visited /checkout
RUN   shop prices      visited /shop
SKIP  about page       visited only /about
```

After [setup][playwright], preview the selection before running it.

```sh
npx route-impact diff --base origin/main
npx route-impact playwright select
npx route-impact playwright run
```

The map records visits. It can't tell which assertions a test made. New tests and tests with incomplete recordings still run. Keep a regular full run for changes the build can miss, such as backend behavior.

## Integrations

| Use with | What you can do |
| --- | --- |
| [Coding agents][skill] | Add `--format json` so the agent can inspect `verify.unexpected`, narrow its edit and rerun the same check. |
| [GitHub Actions][ci] | Report affected routes on a PR or fail CI when another route changes. |
| [JavaScript and TypeScript][sdk] | Compare build folders from your own code. |

Before blocking merges, run `npx route-impact doctor` to check for unstable builds. Keep your behavior tests. A build comparison can't tell you whether the price is correct.

## Guides and examples

[Install and set up][start] · [Commands][commands] · [Saved builds][checkpoints] · [How it works][internals] · [Troubleshooting][help]

[Example apps][examples] · [Playwright and e2e demo (37s)][guide] · [Terminal walkthrough][terminal]

[MIT license](https://github.com/kasin-it/route-impact/blob/main/LICENSE)

[demo]: https://cdn.jsdelivr.net/gh/kasin-it/route-impact@109247fd5b2999929bbbdd5cb82818954920f3e6/docs/assets/agent-check.mp4
[guide]: https://cdn.jsdelivr.net/gh/kasin-it/route-impact@027baf3633e476a1d2b7056951a3d7f691e6e0c4/docs/assets/route-impact.mp4
[terminal]: https://cdn.jsdelivr.net/gh/kasin-it/route-impact@027baf3633e476a1d2b7056951a3d7f691e6e0c4/site/public/assets/demo.mp4
[frameworks]: https://route-impact.vercel.app/docs/frameworks
[styles]: https://route-impact.vercel.app/docs/computed-styles
[skill]: https://github.com/kasin-it/route-impact/blob/main/.agents/skills/route-impact/SKILL.md
[ci]: https://route-impact.vercel.app/docs/ci
[playwright]: https://route-impact.vercel.app/docs/playwright
[e2e]: https://route-impact.vercel.app/docs/e2e
[sdk]: https://route-impact.vercel.app/docs/sdk
[start]: https://route-impact.vercel.app/docs/getting-started
[commands]: https://route-impact.vercel.app/docs/commands
[checkpoints]: https://route-impact.vercel.app/docs/checkpoints
[internals]: https://route-impact.vercel.app/docs/how-it-works
[help]: https://route-impact.vercel.app/docs/troubleshooting
[examples]: https://github.com/kasin-it/route-impact/tree/main/examples
