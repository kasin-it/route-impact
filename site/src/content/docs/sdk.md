---
title: SDK
description: Use route-impact from JavaScript or TypeScript with compareBuilds and verifyBuilds, and read the JSON result shape that the CLI also prints.
order: 8
updated: 2026-12-14
---

The package exports the same functions the CLI uses. It is an ES module and ships TypeScript types.

## Compare two builds

```ts
import { compareBuilds, formatText } from 'route-impact';

const diff = compareBuilds('base/.next', 'head/.next');

console.log(diff.summary.changed); // ['/checkout', '/shop']
console.log(formatText(diff));     // the same report the CLI prints
```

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

`options.framework` on `compareBuilds` and `verifyBuilds` skips auto-detection.

## The result: DiffResult

This is also what `--format json` prints and what project mode writes to `.route-impact/diff.json`.

```ts
interface DiffResult {
  schema: 'route-impact/diff-1';
  framework: string;
  frameworkVersion?: string;
  base: string;                 // label of the old build
  head: string;                 // label of the new build
  routes: RouteDiff[];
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
  status: 'unchanged' | 'changed' | 'indeterminate' | 'added' | 'removed';
  reasons: string[];            // human-readable, most specific first
  changes: AssetChange[];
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
