---
title: Checkpoints
description: How route-impact stores saved builds in the git-ignored .route-impact folder, and how to save, list, compare and remove checkpoints.
order: 3
updated: 2026-12-15
---

For a fresh comparison without a checkpoint, use [`route-impact diff --base main`](/docs/commands#three-ways-to-name-the-builds). This leaves saved checkpoints intact.

A checkpoint is a saved copy of the build output at one moment. `diff` and `verify` compare the current build with a checkpoint.

## The .route-impact folder

`route-impact init` creates one folder in the project root and keeps everything there:

```text
.route-impact/
  .gitignore               contains "*": the folder ignores itself
  config.json              build command, output folder, default checkpoint
  checkpoints/
    base/
      build/               a copy of the build output
      hashes.json          normalized file hashes and route hashes
      meta.json            when it was saved, from which commit, how many routes
      styles.json.gz       computed styles and their route hashes, if saved with --styles
  diff.json                the last comparison made in project mode
  test-views.json          the e2e test map, if you use the e2e integration
```

Nothing in this folder is committed, and the project's own `.gitignore` is not changed. Because the folder is ignored, the settings are per machine: every developer runs `route-impact init` once.

The CLI checks the saved hash index against the checkpoint contents before reusing it. If the index is missing, outdated or unreadable, it computes hashes from the saved build. You can compare older checkpoints without saving them again. The build files and style snapshots remain available to explain individual changes.

## config.json

```json
{
  "build": "npm run build",
  "output": "build",
  "default": "base"
}
```

| Key | Meaning |
| --- | --- |
| `build` | Shell command run in the project root to build the app |
| `output` | Build output folder, relative to the project root |
| `framework` | Optional. Set it to skip auto-detection |
| `default` | The checkpoint that `diff` and `verify` compare against |

You can edit this file by hand.

## One checkpoint by default

There is one checkpoint after `init`, named `base`. For most work that is enough:

```bash
git switch main
route-impact save          # rebuild and replace "base"
```

Run this again whenever `main` moves on, so that the comparison does not include other people's changes.

## More checkpoints

Save a named checkpoint to compare against another moment:

```bash
route-impact save before-refactor                    # build, then save under a name
route-impact checkpoints                             # list them
route-impact diff --from before-refactor             # that checkpoint against the current build
route-impact diff --from base --to before-refactor   # two checkpoints, nothing is built
route-impact save release-12 --default               # save, and make it the default
route-impact remove before-refactor
```

Names may contain letters, digits, dots, dashes and underscores, up to 64 characters.

Example output of `route-impact checkpoints`:

```text
* base            · main@d6ec499 · 2026-12-14 14:22 · 5 routes
  before-refactor · fix/copy@d6ec499+changes · 2026-12-14 15:03 · 5 routes

* default: used by diff and verify unless you pass --from <name>
```

`+changes` means there were uncommitted changes when the checkpoint was saved.

## What is saved

- The build output folder, without the bundler's `cache` folder.
- `meta.json`: the save time, framework, route count, and the git commit, branch and whether the working tree had uncommitted changes.

A checkpoint is a copy of whatever is checked out when you run `save`. route-impact does not check out other branches for you.

## Warnings

Before comparing, route-impact warns on stderr when:

- The checkpoint's commit is not in the history of what is checked out. The comparison would include unrelated changes. Fix: switch to the main branch and run `route-impact save`.
- The checkpoint was saved with uncommitted changes.

## Builds are fresh by default

`diff`, `verify` and `save` run the build command first, so a stale build is never compared or saved. Pass `--no-build` to use the output that is already there.
