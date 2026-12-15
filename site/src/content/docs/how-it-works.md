---
title: How it works
description: How route-impact detects which routes changed between two builds, what each route status means, and what the report explains about a change.
order: 6
updated: 2026-12-15
---

route-impact compares what you ship, not your source code. That is why a change in a shared file shows up on every route that loads it.

## The four steps

1. **Read the build's own records.** Every framework writes manifests that say which files each route loads: its own code, layouts, shared chunks, styles, server code and prerendered HTML. An adapter per framework reads them for both builds. No code from the build is executed.
2. **Remove the noise.** Bundlers put a content hash in every file name, and those names appear inside other files. When one module changes, many files are renamed. route-impact gives each file a stable id, and replaces hashed file names, build ids and timestamps inside file contents before comparing.
3. **Compare route by route.** For each route, route-impact hashes the sorted set of logical file IDs and normalized content hashes. It reports added and removed routes by name and skips detailed file comparisons when the hashes match. When they differ, it checks which files changed and whether the route uses the affected code or CSS. Computed styles have a separate [route hash](/docs/commands#route-hashes).
4. **Explain.** For each changed file the report gives its role, the other routes that share it, and where possible the source module inside it that changed.

## Route statuses

| Status | Text label | Meaning |
| --- | --- | --- |
| `changed` | `CHANGED` | At least one file the route loads has different content |
| `unchanged` | (not listed) | The normalized files match, or the changes could be attributed to other routes |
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

## Shared stylesheets

Tailwind and UnoCSS put every class of the app into one stylesheet that all routes load. Add one new class to one component and that file changes for every route.

route-impact therefore compares a changed stylesheet rule by rule:

1. It finds the rules that were added, removed or edited.
2. It takes the class and attribute names from their selectors. `.lg\:p-6` needs the name `lg:p-6`.
3. A route counts as changed only if its own files (scripts, markup, prerendered pages) mention those names.

The report then names the rules:

```text
stylesheet changed: assets/app-[hash].css — rules: .place-items-center — also used by /shop
```

A note lists how many routes were left out. The rule-by-rule comparison gives up, and every route counts, when:

- a changed rule has no class or attribute in its selector, such as `h1`, `body` or `:root`
- an `@font-face` or `@import` changed, or rules changed their order
- a changed custom property or `@keyframes` is read by a rule like that

Two things it cannot see. A class name that code puts together at run time (`'p-' + size`) is not found in the files. Neither is a class that only arrives with data, such as HTML from a CMS.

There is one safeguard for that: when no route's files mention the changed rules at all, the change counts for every route that loads the stylesheet. It does not help when some routes mention a class in their code and others only receive it with data. If your app does that, pass `--strict-css`: then every route that loads a changed stylesheet counts.

Styles inlined into the HTML of each page are not compared this way.

## Files that belong to no route

A file that no manifest lists but a route's code mentions by name is still tied to that route. Examples are a stylesheet imported as a URL, a font a stylesheet points at, or a chunk loaded on demand.

Some changed files are not loaded by any route, such as middleware or a server entry. They are listed separately as "changed files that belong to no route". They are warnings by default. `verify --fail-on-unattributed` makes them fail the check.

## What it cannot see

The comparison covers the build output only. See [Troubleshooting](/docs/troubleshooting) for the limits.
