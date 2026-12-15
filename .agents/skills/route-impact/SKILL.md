---
name: route-impact
description: Verify the scope of a web app change with route-impact when asked to limit edits to specific pages, review affected routes, or diagnose a failing route-impact CI check. Use for supported production builds, including changes to shared components and styles.
---

# Verify route impact

Work from the app directory. Use the project's installed `route-impact` binary. Check `--help` if its version is uncertain. Derive the intended routes from the task or PR. If scope is unclear, report the diff and leave the allowed set open.

## Choose a comparison

- Prefer an explicitly supplied pair of builds or the project's existing checkpoint when it represents the intended baseline. Never overwrite a baseline to clear a failure.
- Without a checkpoint, use `--base <ref>` with the PR base SHA or the appropriate local branch. This installs dependencies and builds the base in a temporary Git checkout, then builds current files including uncommitted edits. Use only trusted build commands. If the ref is missing, report that rather than silently switching refs.
- If the project has no known stability check, or an unrelated change affects many routes, run `route-impact doctor --format json`. It builds the current app twice. Review `doctor.unstable`, `doctor.indeterminate`, `doctor.uncheckedStyles` and `doctor.advice`.

```bash
route-impact diff --base main --format json
route-impact verify --base main --expect /checkout,/cart --format json
```

Omit `--base main` for a checkpoint. Pass two build folders in place of that flag for existing outputs. Use `--no-build` only with a known-current project build and checkpoint. Quote globs and patterns such as `'/orders/[id]'`. A concrete address like `/orders/42` permits the whole dynamic route.

Keep the default file check for logic, including pricing or validation changes. Use `--styles` when the task calls for browser checks on trusted code. Use `--styles-only` for a style-only verdict. Inspect `styles.pages` and `styles.unknown` for coverage. Unchecked routes fall back to file comparison.

## Act on the result

- Read JSON on stdout even on exit 1. Exit 2 means the check could not run. Resolve the input, dependency or build issue before drawing conclusions.
- Review `summary.changed`, `added`, `removed`, `indeterminate`, and `unattributed` alongside `verify.ok`, `verify.unexpected` and `verify.unknownExpected`. An unknown expectation can be a typo even if verification passes.
- For each unexpected route, inspect `explanations` entries whose `unexpected` list contains it. Start with shared sources, then check files, CSS rules and prerendered pages. Inspect `styles.pages` for specific elements and properties.
- When authorized to fix the change, narrow the shared edit and rerun the same check. Keep the original allowed routes unless the user changes scope. Report unresolved routes and any coverage gaps. Identical builds alone cannot establish runtime behavior.
