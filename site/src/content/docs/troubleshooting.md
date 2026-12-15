---
title: Troubleshooting
description: Fix route-impact diffs that show too many changed routes, understand common errors and warnings, and see what the tool cannot detect.
order: 11
updated: 2026-12-14
---

## First check: compare a build with itself

Build the same commit twice and compare the two builds:

```bash
route-impact save same-commit      # builds and saves
route-impact diff --from same-commit
```

Every route should be unchanged. If routes show as changed, the build is not reproducible, and the sections below apply.

## Every route shows as changed

| Cause | Fix |
| --- | --- |
| The two builds used different environment variables that are inlined into the code, such as `NEXT_PUBLIC_*` or `import.meta.env` values | Build both with the same values. A changed inlined value is a real change |
| Different Node version or lockfile | Use the same for both builds |
| Next.js with webpack, built in two different folders | Build both in the same absolute path |
| Next.js with Turbopack picks a parent folder as the workspace root | Set `turbopack: { root: __dirname }` in `next.config.js` |
| Angular built without stats files | Build with `ng build --stats-json` |
| SvelteKit without a fixed version name. The default version is a timestamp, and the minifier then picks different variable names from build to build | Set `version.name`. See [Frameworks](/docs/frameworks#sveltekit) |
| Nuxt built once with and once without the `.nuxt` folder in place | Run `nuxt prepare` before both builds, or install the same way both times |
| The build downloads something, such as web fonts or CMS content, and one of the two builds got a different answer or none | Build both with the same data. A different download is a real change in the output |
| A root layout, or a stylesheet rule that applies to plain elements, really changed | This is correct: every route loads it |
| A dependency was updated | This is correct when the dependency ends up in shared code |

## The checkpoint is out of date

Warning text:

```text
route-impact: warning: checkpoint "base" was saved from commit 1a2b3c4, which is not in the history of what you have checked out.
```

The saved build comes from a commit your branch does not contain, so the comparison includes other changes. Fix:

```bash
git switch main
route-impact save
git switch -
```

## Common errors

| Message | Meaning and fix |
| --- | --- |
| `this folder is not set up yet; run route-impact init here first` | `diff` or `verify` was run without build folders in a project without `.route-impact/`. Run `route-impact init`, or pass two build folders |
| `could not find the build output` | `init` found no build in the usual folders. Pass `--output <folder>` |
| `no "build" script found in package.json` | Pass `--build "<command>"`, or build yourself and pass `--no-build` |
| `the build command failed` | Fix the build. The build's own output is printed above the message |
| `there is no checkpoint "<name>"` | Run `route-impact checkpoints` to see the saved ones |
| `could not recognize the build in <folder>` | Pass `--framework <name>` |
| `verify needs at least one --expect <route>` | Add `--expect`, or use `diff` to only list changes |
| `expected route /x matches no route in the build` | The route name is wrong. Run `route-impact routes` to list the real ones |

## A route is reported as indeterminate

A shared bundle changed and the change could not be tied to specific routes. Options:

- If the change to that route is intended, name it with `--expect`. Expected routes never fail the check.
- Accept it for this run with `--allow-indeterminate`.

## Limits

- **Only the build output is compared.** Runtime data, request-time environment variables, backend responses, and redirects or middleware configured outside the framework are not in it. An unchanged build does not prove unchanged behavior.
- **Prerendered pages that embed build-time data** change when the data changes. They are reported as prerendered output changes.
- **Framework internals change.** The adapters read files that frameworks do not document as stable. See the tested versions in [Frameworks](/docs/frameworks).
- **route-impact does not check out other branches.** A checkpoint is a copy of the build of whatever is checked out when it is saved.
