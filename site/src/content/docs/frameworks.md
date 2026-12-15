---
title: Frameworks
description: Supported frameworks, the versions route-impact is tested with, the build output folder it reads for each, and per-framework setup notes.
order: 5
updated: 2026-12-15
---

route-impact detects the framework from the build output. Use `--framework <name>` to choose it yourself.

## Support table

| Framework | `--framework` | Tested with | Build output | Notes |
| --- | --- | --- | --- | --- |
| Next.js | `next` | 16.5 | `.next/` | Turbopack and webpack, App Router and Pages Router |
| SvelteKit | `sveltekit` | 3.5 | `.svelte-kit/output/` | Server-rendered and prerendered pages |
| Nuxt | `nuxt` | 4.7 | `.output/` | Server-rendered and prerendered pages |
| React Router | `react-router` | 8.5 | `build/` | Framework mode |
| Astro | `astro` | 7.5 | `dist/` | Static output only |
| Angular | `angular` | 22.3 | `dist/<app>/` | Application builder. Build with `--stats-json` |
| Plain HTML | `static-html` | any | any folder | Every `.html` file is a route |

Each adapter is tested against real production builds of the same sample app: a clean rebuild, a change to one page, a change to a shared component, and a change to global CSS.

"Tested with" is the version the tests run against. Other versions may work. A major framework upgrade can change the build's internal files and need an adapter update.

## Next.js

- Both bundlers are supported: `next build` (Turbopack) and `next build --webpack`.
- With webpack, build both versions at the same absolute path. Webpack's module ids include the project path. route-impact warns when the paths differ.
- With Turbopack, pin the workspace root so both builds resolve modules the same way:

```js
// next.config.js
module.exports = {
  generateBuildId: async () => process.env.COMPARISON_VERSION,
  turbopack: { root: __dirname },
};
```

- A dynamic route with prerendered pages, such as `/blog/[slug]`, is one route. When some of its pages changed, the report names them: `prerendered pages changed (2 of 64): /blog/hello, /blog/world`. In JSON they are in the route's `pages` list.
- Pages that render something different on every build show up as "only prerendered output changed". Seen on a real site: a feed with the build time in it, and a list shown in random order. Next.js can also write the parts of a streamed page in a different order from build to build.
- When `NEXT_TURBOPACK_WRITE_ROUTES_HASHES_MANIFEST=1` is set during the build, route-impact also reads Next's own per-route hashes and reports whether they agree with its result.

## SvelteKit

For comparison builds, use the same version name on both sides. Keep the usual unique version for deployments. Without it the version is a timestamp, and in SvelteKit 2 that is enough for the minifier to rename variables in the main chunk, so every route shows as changed on some builds.

```js
// vite.config.js
sveltekit({ version: { name: process.env.COMPARISON_VERSION } })
```

Set `COMPARISON_VERSION` to the same value in both comparison jobs. In SvelteKit 2 the setting is in `svelte.config.js`:

```js
// svelte.config.js
export default { kit: { version: { name: process.env.COMPARISON_VERSION } } };
```

## Nuxt

Run `nuxt prepare` before each build, or install dependencies the same way both times. A build that starts without the `.nuxt` folder can format the server code differently from one that starts with it, and then every route shows as changed.

Set `buildId` in `nuxt.config.ts`. route-impact ignores the timestamps and etags that Nitro writes into each build.

## React Router

The server build is one bundle for all routes. route-impact splits it by module and maps each module back to its route. A change that sits only in server code shared by all routes, such as a loader helper, is reported for every route, usually as indeterminate.

A stylesheet imported as a URL (`import href from './docs.css?url'`) is tied to the routes whose code mentions it.

## Astro

Only static output is supported. `output: "server"` is not supported yet.

## Angular

Build with `ng build --stats-json`. Without the stats files, a change to one page renames every lazy chunk and the diff is noisy.

Both kinds of app work. For a server-rendered or prerendered app the routes come from the server manifest. For a client-rendered app route-impact reads the router configuration in the browser bundle (`path`, `loadComponent`, `loadChildren`, `children`). Routes with `redirectTo` are left out.

## Plain HTML

Any folder of `.html` files works. `checkout/index.html` is the route `/checkout`, `about.html` is `/about`, and `index.html` is `/`. route-impact follows each page's `<script>` and `<link>` tags to find the files it loads.

## Not supported yet

Astro server output, Gatsby, TanStack Start, Qwik and SolidStart. A static export of any of them works as plain HTML.
