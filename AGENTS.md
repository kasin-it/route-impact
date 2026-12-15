# AGENTS.md

Guidance for AI agents, in two parts: using route-impact in a project, and working on this repository.

## Using route-impact

route-impact compares two production builds of a web app and reports which routes changed, and why.

```bash
route-impact init                        # once, on the main branch: build and save the old version
route-impact verify --expect /checkout   # after a change: build, compare, fail if other routes changed
route-impact diff --format json          # list changes as JSON
```

- `route-impact doctor --format json` builds twice and reports unstable routes. Review `doctor.stable`, `doctor.unstable`, `doctor.indeterminate` and `doctor.advice`.
- `route-impact verify --base main --expect /checkout` needs no checkpoint. It installs and builds the local Git revision in a temporary checkout and builds the working tree. Use trusted install and build scripts.
- For unexpected changes read `verify.unexpected` and `explanations` in JSON. A `shared-source` entry ties changed copies of a module to their routes.
- Exit codes: `0` success, `1` verification failed or doctor found issues, `2` usage or input error. Treat `1` and `2` differently.
- `--format json` prints the result on stdout. Read `summary.changed` (list of routes) and, for `verify`, `verify.ok`. Build output and warnings go to stderr.
- With two build folders no setup is needed: `route-impact verify <old-build> <new-build> --expect <route>`.
- `--expect` takes one route or a comma-separated list (`--expect /checkout,/cart`) and is repeatable. It accepts globs (`'/shop/*'`) and concrete addresses of dynamic routes (`/blog/hello` for `/blog/[slug]`).
- State lives in `.route-impact/` in the project root. The folder ignores itself in git. Do not commit it and do not add it to `.gitignore`.
- `diff`, `verify` and `save` run the project's build command first. Pass `--no-build` only when the build output is known to be current.
- A route reported as `indeterminate` means route-impact could not tell. Do not report it as unchanged.
- `--styles` also compares computed styles in a headless browser. Dynamic routes use sample addresses. `--styles-only` falls back to files for unchecked routes. It needs Chrome, Chromium or Edge. Use `--base` to capture both versions directly. In checkpoint mode save the baseline with `init --styles` or `save --styles`. In JSON, read `styles.different` (routes) and `styles.pages`.
- With a recorded Playwright map and a fresh diff, `route-impact playwright select --format json` explains `keep` and `skip`. `route-impact playwright run` executes the selected tests.
- The default comparison reads build output only. An unchanged build does not prove unchanged runtime behavior.

Full documentation is in `site/src/content/docs/` as Markdown, one file per topic: `getting-started.md`, `commands.md`, `checkpoints.md`, `ci.md`, `frameworks.md`, `how-it-works.md`, `computed-styles.md`, `e2e.md`, `playwright.md`, `sdk.md`, `troubleshooting.md`. On the published site the same pages are at `/docs/<name>.md`, with an index at `/llms.txt`.

## Working on this repository

| Folder | Contents |
| --- | --- |
| `src/` | The CLI and SDK, in TypeScript. `src/cli.ts` is the entry point; `src/adapters/` has one file per framework; `src/project.ts` is `init` and checkpoints |
| `test/` | Tests, run with Node's test runner directly on the TypeScript sources |
| `fixtures/builds/` | Real production builds the tests compare. Rebuilt from `examples/` with `npm run fixtures` (slow, needs network) |
| `examples/` | One sample app per framework, each with a runnable demo |
| `site/` | Landing page and documentation (Astro). See `site/README.md` |
| `video/` | The demo video (Remotion). See `video/README.md` |

```bash
npm install          # also compiles to dist/
npm test             # all tests; takes about 20 seconds
npm run check        # Oxlint, Oxfmt, type checks for source and tests, then all tests
npm run format       # apply Oxfmt to maintained code
npm run typecheck
npm run build        # compile src/ to dist/
```

Rules for changes:

- Node 22.18 or newer. The sources use only TypeScript syntax that Node can strip, so no enums, namespaces or parameter properties. Relative imports end in `.ts`.
- Never execute code from a build being analysed. Adapters parse it with acorn (`src/util/js.ts`). The one exception is the opt-in computed-styles check in `src/styles/`, which starts the app and loads its pages in a browser because the user asked for it.
- A new or changed adapter needs a fixture and a case in `test/fixtures.test.ts`: a clean rebuild must report nothing, and the `checkout`, `price` and `css` variants must report the expected routes.
- When a command, flag, exit code or output format changes, update `site/src/content/docs/commands.md` and the `HELP` text in `src/cli.ts` in the same change, then run `npm run audit` in `site/`.
- When the supported frameworks or tested versions change, update the list in `README.md`, `site/src/data/frameworks.ts`, `site/src/content/docs/frameworks.md` and `video/src/header/frameworks.ts`.
- A change that users of the CLI or SDK will notice needs a changeset: run `npx changeset`, or add a file like the ones in `.changeset/`. Changes to tests, the site, the video or the examples do not. `.changeset/README.md` describes how a release is made.
- Do not add attribution lines for AI tools to commits or pull requests.
