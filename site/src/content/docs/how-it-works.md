---
title: How it works
description: How route-impact detects which routes changed between two builds, what each route status means, and what the report explains about a change.
order: 6
updated: 2026-12-14
---

route-impact compares what you ship, not your source code. That is why a change in a shared file shows up on every route that loads it.

## The four steps

1. **Read the build's own records.** Every framework writes manifests that say which files each route loads: its own code, layouts, shared chunks, styles, server code and prerendered HTML. An adapter per framework reads them for both builds. No code from the build is executed.
2. **Remove the noise.** Bundlers put a content hash in every file name, and those names appear inside other files. When one module changes, many files are renamed. route-impact gives each file a stable id, and replaces hashed file names, build ids and timestamps inside file contents before comparing.
3. **Compare route by route.** A route is `changed` when any file it loads has different content after step 2.
4. **Explain.** For each changed file the report gives its role, the other routes that share it, and where possible the source module inside it that changed.

## Route statuses

| Status | Text label | Meaning |
| --- | --- | --- |
| `changed` | `CHANGED` | At least one file the route loads has different content |
| `unchanged` | (not listed) | Every file the route loads is identical after normalizing |
| `indeterminate` | `MAYBE` | A shared bundle changed and route-impact cannot tell whether this route is affected |
| `added` | `ADDED` | The route exists only in the new build |
| `removed` | `REMOVED` | The route exists only in the old build |

`verify` fails on `indeterminate` routes unless you pass `--allow-indeterminate`. route-impact reports `indeterminate` instead of guessing.

## File roles

Each reason names the role of the file that changed:

| Role | Meaning |
| --- | --- |
| page | The route's own code |
| layout | A layout the route is rendered inside |
| client chunk | A shared JavaScript chunk |
| stylesheet | CSS |
| server code | Code that renders the route on the server |
| runtime | The framework's own runtime |
| prerendered output | HTML or data generated at build time |

## How a change is explained

Example reason:

```text
client chunk changed: client/assets/Price-[hash].js — also used by /shop
```

- `client chunk` is the role.
- `client/assets/Price-[hash].js` is the file, with its hash removed.
- `also used by /shop` lists other routes that load the same file. `used by every route` means all of them do.
- `modules: app/components/Price.jsx` appears when the changed source module inside a bundle could be found, from module markers or source maps.
- For HTML files the report says which part changed: markup, an inline style, an inline script, or script and stylesheet tags.

## Files that belong to no route

Some changed files are not loaded by any route, such as middleware or a server entry. They are listed separately as "changed files that belong to no route". They are warnings by default. `verify --fail-on-unattributed` makes them fail the check.

## What it cannot see

The comparison covers the build output only. See [Troubleshooting](/docs/troubleshooting) for the limits.
