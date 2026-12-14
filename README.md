# route-impact

See which pages a pull request really changed.

route-impact compares two production builds of a web app and lists every route whose output changed, and why. If a change was meant to touch only `/checkout`, the check fails when any other page changed too.

![A terminal session: route-impact catches a change that also reached /shop, then passes after the fix](docs/assets/demo.gif)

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

## Works with

Next.js, SvelteKit, Nuxt, React Router, Astro, Angular, and any folder of static HTML. It only reads the build output, so there is nothing to add to your app.

## Docs

- [Getting started](site/src/content/docs/getting-started.md)
- [Commands](site/src/content/docs/commands.md)
- [Checkpoints](site/src/content/docs/checkpoints.md): saved builds and the `.route-impact/` folder
- [CI](site/src/content/docs/ci.md)
- [Frameworks](site/src/content/docs/frameworks.md): tested versions and setup notes
- [How it works](site/src/content/docs/how-it-works.md)
- [e2e integration](site/src/content/docs/e2e.md): run only the tests that visit changed pages
- [SDK](site/src/content/docs/sdk.md)
- [Troubleshooting](site/src/content/docs/troubleshooting.md)

[`examples/`](examples) has a sample app for every framework, each with a demo you can run. [`AGENTS.md`](AGENTS.md) is for AI agents that use the tool or work on this repository.

## License

MIT
