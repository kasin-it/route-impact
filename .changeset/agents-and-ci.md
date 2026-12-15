---
"route-impact": minor
---

Compare your working tree with a Git revision using `diff --base main` or `verify --base main`. Run `doctor` to identify unstable routes before enforcing a CI check. JSON reports now group shared modules, assets and affected routes in `explanations` and list unexpected routes in `verify.unexpected`. The SDK exports `compareGitBase`, `doctor` and `explainDiff`.

The repository includes a GitHub Action for pull request summaries and a route-impact skill for coding agents.
