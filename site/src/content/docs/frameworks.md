---
title: Frameworks
description: Supported frameworks, the versions route-impact is tested with, the build output folder it reads for each, and per-framework setup notes.
order: 5
updated: 2026-12-14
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
  generateBuildId: async () => process.env.GIT_SHA ?? 'local',
  turbopack: { root: __dirname },
};
```

- When `NEXT_TURBOPACK_WRITE_ROUTES_HASHES_MANIFEST=1` is set during the build, route-impact also reads Next's own per-route hashes and reports whether they agree with its result.

## SvelteKit

Set a version name so it does not change between builds:

```js
// vite.config.js
sveltekit({ version: { name: process.env.GIT_SHA ?? 'local' } })
```

## Nuxt

Set `buildId` in `nuxt.config.ts`. route-impact ignores the timestamps and etags that Nitro writes into each build.

## React Router

The server build is one bundle for all routes. route-impact splits it by module and maps each module back to its route.

## Astro

Only static output is supported. `output: "server"` is not supported yet.

## Angular

Build with `ng build --stats-json`. Without the stats files, a change to one page renames every lazy chunk and the diff is noisy.

## Plain HTML

Any folder of `.html` files works. `checkout/index.html` is the route `/checkout`, `about.html` is `/about`, and `index.html` is `/`. route-impact follows each page's `<script>` and `<link>` tags to find the files it loads.

## Not supported yet

Astro server output, Gatsby, TanStack Start, Qwik and SolidStart. A static export of any of them works as plain HTML.
