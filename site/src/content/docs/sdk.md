---
title: SDK
description: Use route-impact from JavaScript or TypeScript with compareBuilds and verifyBuilds, and read the JSON result shape that the CLI also prints.
order: 10
updated: 2026-12-15
---

The package exports the same functions the CLI uses. It is an ES module and ships TypeScript types.

## Compare two builds

```ts
import { compareBuilds, formatText } from 'route-impact';

const diff = compareBuilds('base/.next', 'head/.next');

console.log(diff.summary.changed); // ['/checkout', '/shop']
console.log(formatText(diff));     // the same report the CLI prints
```

For a single build, `normalizeBuild(loadBuild(dir)).routeHashes` returns the file hashes keyed by route. For a browser capture, `styleHashes(set)` returns hashes for routes with complete samples. See [Route hashes](/docs/commands#route-hashes) for how to interpret them.

## Check that only expected routes changed

```ts
import { verifyBuilds } from 'route-impact';

const { diff, verify } = verifyBuilds('base/.next', 'head/.next', {
  expect: ['/checkout'],
  allowIndeterminate: false,
  requireChange: false,
  failOnUnattributed: false,
});

if (!verify.ok) {
  console.error(verify.messages.join('\n'));
  process.exit(1);
}
```

## Git baselines and stability checks

```ts
import { compareGitBase, doctor, explainDiff, verifyDiff } from 'route-impact';

const { doctor: check } = await doctor(process.cwd());
if (!check.stable) console.warn(check.advice);

const diff = await compareGitBase(process.cwd(), 'main');
const verification = verifyDiff(diff, { expect: ['/checkout'] });
const causes = explainDiff(diff, verification);
console.log(causes.filter(cause => cause.unexpected.length));
```

Both build helpers accept `build`, `output`, `framework` and `strictCss`. Set `capture: {}` to opt into browser checks, or supply capture and server options inside `capture`. For verification, set `styles: 'also'` or `'only'` when the diff contains styles. The Git helper also accepts `install` to customize baseline installation. The current checkout needs its dependencies installed.

`doctor` returns `{ diff, doctor }`. The CLI exposes the same diagnostics under `doctor` and the output of `explainDiff` under [`explanations`](/docs/commands#structured-explanations). The SDK's `verifyDiff` returns route objects in `unexpected` and `indeterminate`. The CLI serializes these two arrays as route names.

## Verify computed styles

Capture each version while its build is available. For two static builds, pass the snapshots directly to `verifyBuilds`.

```ts
import { captureBuild, loadBuild, verifyBuilds } from 'route-impact';

const base = await captureBuild(loadBuild('old-dist'), undefined);
const head = await captureBuild(loadBuild('new-dist'), undefined);
const { diff, verify } = verifyBuilds('old-dist', 'new-dist', {
  expect: ['/checkout'],
  styleSets: { base, head },
  styles: 'only',
});

console.log(diff.summary.changed, diff.styles?.different, verify.ok);
```

Use `styles: 'also'` to count both file and style changes. With `'only'`, routes without a usable comparison fall back to their files. Both modes require snapshots. With an existing file diff, call `verifyDiff(withStyles(diff, base, head), options)`.

For server builds pass the project directory as the second argument to `captureBuild`, or use `captureStyles(url, model)` when the app is already running. Store captures with `saveStyleSet(path, set)` and read them with `loadStyleSet(path)`. Only capture [trusted builds](/docs/computed-styles).

## Functions

| Function | Returns |
| --- | --- |
| `compareBuilds(oldDir, newDir, options?)` | `DiffResult` |
| `verifyBuilds(oldDir, newDir, options)` | `{ diff: DiffResult, verify: VerifyResult }` |
| `verifyDiff(diff, options)` | `VerifyResult` |
| `loadBuild(dir, framework?)` | `BuildModel`: every route and the files it loads |
| `diffBuilds(oldModel, newModel)` | `DiffResult` |
| `formatText(diff)`, `formatMarkdown(diff)` | A report as a string |
| `initProject(root, options?)` | Sets up `.route-impact/` and saves the checkpoint `base` |
| `saveCheckpoint(root, config, name)` | Saves the current build as a checkpoint |
| `listCheckpoints(root)`, `readCheckpoint(root, name)` | Checkpoint information |

`options.framework` on `compareBuilds` and `verifyBuilds` skips auto-detection. `options.strictCss` counts a changed stylesheet for every route that loads it, like `--strict-css`.

## The result: DiffResult

The CLI extends this structure with `explanations` and the command-specific `verify` or `doctor` result.

```ts
interface DiffResult {
  schema: 'route-impact/diff-1';
  framework: string;
  frameworkVersion?: string;
  base: string;                 // label of the old build
  head: string;                 // label of the new build
  routes: RouteDiff[];
  styles?: StylesResult;        // pages, different, same, unknown and notes
  unattributed: { id: string; file: string; change: 'modified' | 'added' | 'removed' }[];
  summary: {
    changed: string[];
    indeterminate: string[];
    added: string[];
    removed: string[];
    unchanged: number;          // a count, not a list
  };
  notes: string[];
}

interface RouteDiff {
  route: string;
  baseHash?: string;
  headHash?: string;
  baseStyleHash?: string;
  headStyleHash?: string;
  status: 'unchanged' | 'changed' | 'indeterminate' | 'added' | 'removed';
  reasons: string[];            // human-readable, most specific first
  changes: AssetChange[];
  styles?: 'same' | 'different' | 'unknown';
  pages?: string[];             // dynamic route: prerendered addresses that changed, e.g. /blog/hello
  frameworkCheck?: 'agrees' | 'disagrees'; // Next.js with Turbopack only
}

interface AssetChange {
  id: string;                   // stable id of the file across builds
  file: string;                 // path in the new build, or the old one when removed
  role: string;                 // page, layout, client, css, server, runtime, prerender
  change: 'modified' | 'added' | 'removed';
  sharedWith: string[];         // other routes that load this file
  global: boolean;              // true when every route loads it
  sources?: string[];           // source modules that changed inside it, when known
  rules?: string[];             // stylesheet: selectors of the rules that changed, when known
  page?: string;                // prerendered output of a dynamic route: its address
  attribution?: 'direct' | 'region' | 'unknown';
}
```

## The result: VerifyResult

```ts
interface VerifyResult {
  ok: boolean;
  unexpected: RouteDiff[];      // routes that changed but were not expected
  indeterminate: RouteDiff[];   // indeterminate routes that were not expected
  unchangedExpected: string[];  // expected patterns that matched no changed route
  unknownExpected: string[];    // expected patterns that match no route at all
  messages: string[];           // one line per problem or warning
}
```

## Reading the result without the SDK

```bash
route-impact diff --format json | jq '.summary.changed'
route-impact verify --expect /checkout --format json | jq '.verify.ok'
```
