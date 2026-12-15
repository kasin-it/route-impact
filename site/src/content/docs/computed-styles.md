---
title: Computed styles
description: Compare computed styles in Chrome, Chromium or Edge, either alongside build files or as the deciding check for each sampled route.
order: 7
updated: 2026-12-15
---

By default route-impact compares the files of each route. That tells you a route's code is different. It does not tell you whether the page looks different.

The optional check opens the built app in a browser and compares CSS property values on matching elements. It samples dynamic routes. A change to text, an image or a calculation can leave these values identical.

| | Files (default) | Computed styles |
| --- | --- | --- |
| Compares | the built JavaScript, CSS and HTML of each route | what the browser computes for every element on the page |
| A script-only change, such as a price calculation | reported | not reported, unless it changes how the page renders |
| A new class in a shared stylesheet | reported for routes that use the class | reported for pages where an element really renders differently |
| Runs the app | no | yes, in a headless browser |
| Speed | seconds | about one second per page |

## Use it

```bash
route-impact init --styles                              # once, on the main branch
route-impact verify --expect /checkout --styles         # files and computed styles
route-impact verify --expect /checkout --styles-only    # only computed styles decide
```

- `init --styles` saves the computed styles with the checkpoint and remembers the choice, so `save` records them too.
- `--styles` adds the check to `diff` and `verify`. With `verify`, a route outside `--expect` fails when its files changed or its styles changed.
- `--styles-only` lets the styles decide. A route whose pages render with identical styles passes, even when its files changed. A route that could not be opened is judged by its files.

With two build folders the check works for static sites only, because there is no project to start a server from:

```bash
route-impact diff old-dist new-dist --styles
```

## What the report shows

```text
  CHANGED    /[type]/[id]
               - server code changed: server/chunks/build/Base-[hash].mjs — modules: app/components/media/Hero.vue
               - computed styles: /movie/550: 3 of 729 elements differ; e.g. div:2>button:1 border-block-end-color: rgb(229, 231, 235) → rgba(156, 163, 175, 0.2)
  CHANGED    /
               - client chunk changed: chunk:Base — also used by /[type]
               - computed styles: identical

Computed styles: 1 route(s) differ, 4 identical, 3 not checked (5 pages opened)
```

A route whose files are identical but whose pages render differently is listed as `STYLES`. That happens when data or a server outside the build changed.

In JSON the result is under `styles`: one entry per opened page in `styles.pages`, with the number of elements that differ and the first differences (`element`, `property`, `before`, `after`). Each route has `styles`: `same`, `different` or `unknown`.

## How it works

1. route-impact starts the built app, or serves the folder itself when the build is a static site.
2. A headless browser opens each page at 1280×800 and waits until it stops changing: fonts and images loaded, no more changes to the page for 400 ms.
3. It walks the document tree and calls `getComputedStyle` on each element, skipping metadata, stylesheets and scripts. It removes the temporary server origin from local CSS URLs so port changes do not count.
4. Elements are matched by their position in the page, such as `html>body:1>main:1>h1:1`, and compared property by property.

For an app with a server, the styles of the old version are read when the checkpoint is saved, because the old app is not running any more at verify time. If a checkpoint was saved without `--styles`, check out its commit and run `route-impact save <name> --styles`. For a static site this is not needed: the saved build is served again.

## Which pages are opened

- Every route without parameters, such as `/` and `/checkout`.
- For a dynamic route such as `/blog/[slug]`: the first three prerendered pages, when the build has any.
- For a dynamic route with no prerendered pages, nothing is opened until you list addresses in `.route-impact/config.json`:

```json
{
  "pages": {
    "/blog/[slug]": ["/blog/hello"],
    "/product/[id]": ["/product/42"]
  }
}
```

Routes that were not opened are listed in a note and counted as "not checked".

## Starting the app

Static sites (Astro, plain HTML, client-rendered or fully prerendered Angular) need nothing. For other frameworks route-impact uses the usual command on a free port:

| Framework | Command |
| --- | --- |
| Next.js | `npx next start -p {port}` |
| SvelteKit | `npx vite preview --port {port} --strictPort` |
| Nuxt | `node .output/server/index.mjs` |
| React Router | `npx --no-install react-router-serve build/server/index.js` |

For React Router install `@react-router/serve` at the version used by your app or set `--serve`. Next.js built-in `/404` and `/500` error pages are excluded from automatic samples.

If your app starts differently, pass your own command. `{port}` is replaced by a free port, and the `PORT` environment variable is set to it:

```bash
route-impact init --styles --serve "node server.js --port {port}"
route-impact init --styles --serve "npm run start" --url http://localhost:3000
```

The command and the address are saved in `.route-impact/config.json` as `serve` and `url`.

## The browser

Any installed Chrome, Chromium or Edge works. No browser library is needed. route-impact looks in the usual install places and in the folder where Playwright keeps its browsers. To choose one, pass `--browser <path>` or set `CHROME_PATH`.

On Linux systems that forbid the browser's sandbox, such as most containers, the browser is started without it. It only opens pages of your own app.

## Limits

- **Pages that differ on every load are reported on every run.** Examples: a list in random order, a clock, an A/B test, data that changes between the two readings. Compare the same build with itself to see whether a page is stable: `route-impact diff --no-build --styles` right after `route-impact save`.
- **A running server can rewrite the build.** Next.js writes pages that revalidate back into `.next` while it serves them. route-impact compares the files before it starts the app, so a normal run is not affected. But if you use `--no-build` right after a styles run, those pages can show as changed.
- **Incomplete pages.** Two matching HTTP errors, failed loads and matching samples truncated at 20,000 elements give an unknown result. The file comparison decides for these routes.
- **One window size, one state.** Styles are read at 1280×800, as the page looks after loading. Hover and focus states, other screen sizes, dark mode, pseudo-elements, shadow roots and iframe contents are outside the check.
- **Pages behind a login are read as a logged-out visitor sees them.**
- **Elements are matched by position.** When an element is added near the top of a page, the elements after it are compared with their old neighbours, and many of them are reported.
- **It runs your app.** The file comparison never executes anything from the build. This check starts the app and loads its pages in a browser, so use it only on code you trust.
- **Text and images are not compared**, only styles. A changed word shows up only when it changes a size.
