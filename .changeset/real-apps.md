---
"route-impact": minor
---

Changes that came out of running route-impact on real open-source apps.

- A changed stylesheet is now compared rule by rule. A route counts as changed only when its files mention the class names of the rules that changed, so one new Tailwind or UnoCSS class no longer marks every route. `--strict-css` restores the old behaviour.
- Angular: client-rendered apps are supported. Routes are read from the router configuration in the browser bundle, and `stats.json` is read as well as `browser-stats.json`.
- Files that a route's code mentions by name but no manifest lists (a stylesheet imported as a URL, a font, a chunk loaded on demand) now belong to that route. Before, a change to such a stylesheet was reported for no route.
- Subresource-integrity hashes are ignored, so a renamed file no longer changes every file that lists its hash.
- SvelteKit 2: the version hash in the app's global name is ignored.
- Next.js: prerendered pages of a dynamic route now belong to that route, and the report names the pages that changed (`pages` in JSON). Before, they were listed as files that belong to no route.

New: an optional computed-styles check. `--styles` on `init`, `save`, `diff` and `verify` uses headless Chrome, Chromium or Edge to compare computed styles on static pages and sample addresses of dynamic routes. `verify --styles-only` lets the computed styles decide, so a route whose files changed but whose pages render the same passes. Unchecked routes fall back to file comparison. SDK users can pass snapshots from `captureBuild` as `styleSets` to `verifyBuilds`.
