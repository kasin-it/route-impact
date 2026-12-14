# route-impact site

The landing page and the documentation, built with [Astro](https://astro.build). The output is static files in `dist/`, plus one small middleware that gives AI agents Markdown instead of HTML.

```sh
npm install
npm run dev        # live preview while editing
npm run build      # writes dist/
npm start          # serves dist/ the way the deployed site behaves (http://localhost:4321)
npm run audit      # builds, serves and runs the agent readability checks
```

## Writing documentation

Each page is one Markdown file in `src/content/docs/`. Add a file and it appears in the navigation, in `llms.txt` and in the sitemaps.

```md
---
title: Checkpoints
description: One or two sentences, at least 50 characters. Used for search, llms.txt and the sitemap.
order: 3
updated: 2026-12-14
---

The page starts here. Do not repeat the title as a heading; start sections with `##`.
```

Change `updated` when the content really changes: agents use it to judge how fresh a page is.

Write for a reader who cannot ask questions: give the exact command, its flags, its exit codes and an example of its output.

## What agents get

| Address | What it is |
| --- | --- |
| `/llms.txt` | The entry point: a summary, key facts, and a link to the Markdown version of every page |
| `/llms-full.txt` | All documentation in one file |
| `/sitemap.md` | Every page with a one-sentence summary |
| `/docs/<page>.md`, `/docs.md`, `/index.md` | Each page as Markdown, with `title`, `description`, `canonical_url` and `last_updated` on top |
| Any page with `Accept: text/markdown` | The same Markdown, on the page's normal address |
| Any page requested by a known AI agent | The same Markdown |
| A missing page, requested by an agent | A real 404 in Markdown that points to `/llms.txt` and the sitemap |
| `/sitemap.xml`, `/docs/sitemap.xml`, `/robots.txt` | For crawlers. Nothing is blocked |

Every HTML page also carries a canonical link, a link to its Markdown version, and Schema.org data.

## The audit

`npm run audit` runs two checks against a local build:

1. [Vercel's Agent Readability audit](https://www.npmjs.com/package/@vercel/agent-readability) (25 checks), on the site root and on `/docs`. It fails below a score of 100; set `MIN_SCORE` to change that.
2. Our own check of every page, because the audit only samples a few: the three ways to get Markdown return the same text, the headers and frontmatter are there, and no link is broken.

To audit the deployed site: `npx @vercel/agent-readability audit https://your-domain`.

## Hosting

The Markdown-for-agents part needs something that runs in front of the static files. Two options are set up:

- **Vercel.** Set the project's root directory to `site`. `middleware.ts` runs as Routing Middleware, and the site's address is taken from the production domain by itself.
- **Any Node host.** Run `npm run build` and then `npm start`. `scripts/serve.mjs` serves `dist/` with the same middleware. Set `SITE_URL` when building, for example `SITE_URL=https://example.com npm run build`.

On a plain static host without the middleware, the pages, `llms.txt` and the `.md` addresses still work. Only the two "same address" behaviours are missing: `Accept: text/markdown` and agent detection.

`SITE_URL` matters: canonical links, `llms.txt` and the sitemaps use it. Without it, and outside Vercel, the build uses `http://localhost:4321`.

## Where things are

| What | File |
| --- | --- |
| Documentation pages | `src/content/docs/*.md` |
| Landing page | `src/pages/index.astro`, and its Markdown version in `src/lib/landing.ts` |
| Docs page layout and navigation | `src/layouts/Docs.astro` |
| `llms.txt`, `llms-full.txt`, sitemaps, `robots.txt`, `.md` versions | `src/pages/*.ts`, `src/pages/docs/*.ts` |
| Serving Markdown to agents | `middleware.ts` |
| Local and Node server | `scripts/serve.mjs` |
| The audit command | `scripts/audit.mjs` |
| The three example outputs on the landing page | `src/data/cases.ts` |
| The framework table: names, tested versions, logos | `src/data/frameworks.ts` (keep in step with the main README) |
| Colours and base styles | `src/styles/global.css` |
| Fonts | `astro.config.mjs`. They are downloaded at build time and served from the site |
| The demo video and its poster image | `public/assets/`, written by `npm run render:header` in `../video` |

Framework logos come from [Simple Icons](https://simpleicons.org) (CC0). The marks belong to their owners and are shown only to say what is supported.
