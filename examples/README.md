# route-impact examples

One small app per supported framework. Each one has the same pages, so you can compare them:

| Folder | Framework |
| --- | --- |
| [`nextjs`](nextjs) | Next.js (Turbopack or webpack) |
| [`sveltekit`](sveltekit) | SvelteKit |
| [`nuxt`](nuxt) | Nuxt |
| [`react-router`](react-router) | React Router (framework mode) |
| [`astro`](astro) | Astro |
| [`angular`](angular) | Angular |
| [`static-html`](static-html) | Plain HTML, no framework |
| [`ci`](ci) | A GitHub Actions workflow that runs route-impact on every pull request |

Every app has `/checkout` and `/shop` pages that share a `Price` component, plus a global stylesheet.

For a hands-on CSS check with the published npm package, try [one card on ten pages](card/README.md).

## Try one

The examples use the copy of route-impact in this repository, so they also show any change you make to the tool:

```sh
git clone https://github.com/kasin-it/route-impact.git
cd route-impact
npm install                  # also builds route-impact (dist/)

cd examples/react-router     # or any other folder
npm install
npm run demo
```

`npm run demo` builds the app, changes one thing, builds it again, and asks route-impact what changed. Each example has three scenarios:

| Scenario | The change | Result |
| --- | --- | --- |
| `checkout` (default) | A word on the checkout page | Only `/checkout` changed. `verify --expect /checkout` **passes**. |
| `price` | The shared Price component | `/checkout` and `/shop` changed. `verify --expect /checkout` **fails** and names the cause. |
| `css` | The global stylesheet | Every page changed. |

```sh
npm run demo -- price
npm run demo -- css
npm run demo -- --list
```

The demo always puts your source files back, even if a build fails. The builds stay in `.route-impact/base` and `.route-impact/head`, so you can run the CLI on them yourself:

```sh
npx route-impact diff .route-impact/base .route-impact/head
```

Builds take from a few seconds (static-html, Astro) to about a minute (Next.js, Angular, Nuxt). The base build is cached, so a second scenario only builds once.

## Use it on your own app

The demo does what you would do in CI:

1. Build the base branch. Move the build output aside.
2. Build your branch **in the same folder**.
3. Run `route-impact verify <base> <head> --expect /checkout`.

See [`ci/github-actions.yml`](ci/github-actions.yml) for a full workflow.

## Files in each example

- `route-impact.demo.json`: the build command, the output folder and the scenarios. Change it to add your own.
- `demo.mjs`: the demo script. It is the same file in every example.
