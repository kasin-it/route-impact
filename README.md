# route-impact

See which pages a pull request really changed.

## The problem

Your PR changes one file, `price.js`, to fix price formatting on `/checkout`. The diff doesn't show that `/shop` uses it too.

route-impact compares two production builds, shows which routes changed and why, and can fail CI if a change reaches an unexpected page.

[![Play the demo. Changing price.js affects checkout and shop, so tests for both pages run.](docs/assets/route-impact.png)][demo]

[Watch the demo (37s, silent)][demo] · [Download MP4](https://raw.githubusercontent.com/kasin-it/route-impact/main/docs/assets/route-impact.mp4) · [Terminal walkthrough](https://cdn.jsdelivr.net/gh/kasin-it/route-impact@027baf3633e476a1d2b7056951a3d7f691e6e0c4/site/public/assets/demo.mp4)

[demo]: https://cdn.jsdelivr.net/gh/kasin-it/route-impact@027baf3633e476a1d2b7056951a3d7f691e6e0c4/docs/assets/route-impact.mp4

## Install

```bash
npm install --save-dev route-impact
```

Needs Node.js 22.18 or newer.

## Use

```bash
npx route-impact init                        # once, on main: build and save the old version
npx route-impact verify --expect /checkout   # after your change: build, compare, check
```

```text
  CHANGED    /checkout
               - client chunk changed: client/assets/Price-[hash].js — also used by /shop
  CHANGED    /shop
               - client chunk changed: client/assets/Price-[hash].js — also used by /checkout
  3 route(s) unchanged

  unexpected change in /shop: client chunk changed: client/assets/Price-[hash].js

✘ verification failed
```

The command exits with code 1 when another page changed, so CI can block the merge. In CI, pass the two build folders instead of using `init`:

```bash
npx route-impact verify <old-build> <new-build> --expect /checkout
```

Run `npx route-impact doctor` to check for unstable routes. To compare with Git without a checkpoint, use `npx route-impact verify --base main --expect /checkout`.

## Works with

Next.js, SvelteKit, Nuxt, React Router, Astro, Angular, and any folder of static HTML. By default it reads build files. Add `--styles` to `init` and `verify` to check rendered styles too, or use `verify --styles-only` to judge checked pages by their styles.

## Docs

- [Getting started](site/src/content/docs/getting-started.md)
- [Commands](site/src/content/docs/commands.md)
- [Checkpoints](site/src/content/docs/checkpoints.md): saved builds and the `.route-impact/` folder
- [GitHub Action and CI](site/src/content/docs/ci.md)
- [Agent skill](.agents/skills/route-impact/SKILL.md) · Copy the `route-impact` folder into your app’s `.agents/skills/` directory.
- [Frameworks](site/src/content/docs/frameworks.md): tested versions and setup notes
- [How it works](site/src/content/docs/how-it-works.md)
- [Computed styles](site/src/content/docs/computed-styles.md): optional check of what the browser renders, with `--styles`
- [Playwright](site/src/content/docs/playwright.md) · Preview and run tests that visit affected routes
- [e2e integration](site/src/content/docs/e2e.md): run only the tests that visit changed pages
- [SDK](site/src/content/docs/sdk.md)
- [Troubleshooting](site/src/content/docs/troubleshooting.md)

[`examples/`](examples) has a sample app for every framework, each with a demo you can run. [`AGENTS.md`](AGENTS.md) is for AI agents that use the tool or work on this repository.

## License

MIT
