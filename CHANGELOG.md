# route-impact

## 0.2.1

### Patch Changes

- 1a22837: Refresh the README with a shared-card example, links to the published guides and an explanation of how Playwright and e2e select tests from recorded page visits. CLI and SDK behavior is unchanged.

## 0.2.0

### Minor Changes

- 7fb1008: Compare your working tree with a Git revision using `diff --base main` or `verify --base main`. Run `doctor` to identify unstable routes before enforcing a CI check. JSON reports now group shared modules, assets and affected routes in `explanations` and list unexpected routes in `verify.unexpected`. The SDK exports `compareGitBase`, `doctor` and `explainDiff`.

  The repository includes a GitHub Action for pull request summaries and a route-impact skill for coding agents.

- d627ff7: `--expect` now takes several routes in one flag, separated by commas: `route-impact verify --expect /checkout,/cart`. Repeating the flag still works.

  The README is shorter. The details it used to hold are in the documentation.

- 7fb1008: Use the `route-impact/playwright` fixture to record the pages visited by each Playwright test. `playwright index` saves a map during a full run, `playwright select` explains the selection, and `playwright run` runs affected tests and tests without reliable coverage. Playwright is an optional peer dependency.
- 7fb1008: Changes that came out of running route-impact on real open-source apps.

  - A changed stylesheet is now compared rule by rule. A route counts as changed only when its files mention the class names of the rules that changed, so one new Tailwind or UnoCSS class no longer marks every route. `--strict-css` restores the old behaviour.
  - Angular: client-rendered apps are supported. Routes are read from the router configuration in the browser bundle, and `stats.json` is read as well as `browser-stats.json`.
  - Files that a route's code mentions by name but no manifest lists (a stylesheet imported as a URL, a font, a chunk loaded on demand) now belong to that route. Before, a change to such a stylesheet was reported for no route.
  - Subresource-integrity hashes are ignored, so a renamed file no longer changes every file that lists its hash.
  - SvelteKit 2: the version hash in the app's global name is ignored.
  - Next.js: prerendered pages of a dynamic route now belong to that route, and the report names the pages that changed (`pages` in JSON). Before, they were listed as files that belong to no route.

  New: an optional computed-styles check. `--styles` on `init`, `save`, `diff` and `verify` uses headless Chrome, Chromium or Edge to compare computed styles on static pages and sample addresses of dynamic routes. `verify --styles-only` lets the computed styles decide, so a route whose files changed but whose pages render the same passes. Unchecked routes fall back to file comparison. SDK users can pass snapshots from `captureBuild` as `styleSets` to `verifyBuilds`.

- 8033906: Compare normalized file hashes and computed style hashes per route. JSON reports expose hashes for each available side, including added and removed routes. Saved checkpoints reuse validated hashes, and older checkpoints still work.

  Speed up build comparisons by scanning for asset extensions first and parsing shared imports once per build.

### Patch Changes

- 7fb1008: The e2e selector now discovers newly added tests, joins list entries to reports across targets, and keeps tests when a route mapping is stale or computed styles differ. The reporter accepts the runner's read-only results.

  Computed styles can use fully prerendered Angular pages directly. Built-in Next.js error pages no longer make an otherwise stable browser check inconclusive. Plain HTML checkpoints can safely use the project root.

  Concrete URLs now match omitted optional parameters, catch-all routes and SvelteKit route groups during verification and test selection.

- 814f379: Speed up large CLI comparisons by hashing both builds concurrently on multi-core machines. Reuse build detection work, stop CSS searches once a route matches, and capture independent static sites in parallel.
