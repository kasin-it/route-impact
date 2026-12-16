# route-impact launch video

## Agent verification demos

From `video/`, run `npm ci` and then `npm run render:agent` for the combined demo in `out/AgentCheck.mp4`. Run `npm run render:verification` for the three standalone versions. All four videos are silent.

After rendering the combined demo, run `npm run render:readme` with FFmpeg on your PATH. It copies the MP4 to `docs/assets/agent-check.mp4`, exports a GIF that plays once, and saves the final comparison as a PNG for readers who prefer reduced motion. Update the pinned video links in the README after pushing the assets.

| Composition | Duration | Focus |
| --- | --- | --- |
| `AgentCheck` | 18s | Follow the agent’s fix, then compare both attempts against the original expectation. |
| `Readme` | 15s | Follow the shared file to both routes, undo the edit, and apply the fix to checkout alone. |
| `Prices` | 14s | Watch the checkout test pass while an unexpected price change reaches the shop. |
| `Gate` | 14s | Compare two patches in CI with the same route expectation. |

The dialogue and CI display illustrate a run of the [static HTML example](../examples/static-html). The first edit changes `.toFixed(3)` to `.toFixed(2)` in shared `price.js`. The agent then restores that file, puts the two-decimal formatter in `checkout.js`, and loads it only from checkout. The command keeps `--expect /checkout` on both runs. The first run exits 1 and flags `/shop`. The second exits 0. A separate browser assertion checks the displayed total.

## Guided launch film

From `video/`, run `npm ci` and `npm run render:guide` to create `out/Guide.mp4`. Open the `Guide` composition in `npm run studio` to edit the 37-second film.

The opening shows a pull request with one edited file, `site/assets/price.js`. The two HTML files that load it are unchanged, so neither appears in the diff. The diagram follows the edit to both checkout and shop. The viewer sees how to verify the intended route against main, why the check fails, and how Playwright and e2e select tests using recorded visits. The two runner commands are alternatives. Each assumes an existing map and a current diff, as described in the [Playwright](../site/src/content/docs/playwright.md) and [e2e](../site/src/content/docs/e2e.md) guides.

Edit `src/cuts/Guide.tsx` for visuals. The export is silent, with all explanations on screen at 1600 × 1000 and 30 fps.

After rendering, refresh the full video and its standalone poster from `video/`.

```sh
cp out/Guide.mp4 ../docs/assets/route-impact.mp4
npm run still:guide
```

The README links to MP4s on jsDelivr so browsers can show a timeline and playback controls. When replacing either video, push the media first, then update its README link to the full commit SHA containing the new file.

## Combined launch film

Run `npm ci` in `video/` and then `npm run render:mixed` to create `out/Mixed.mp4`. Open the `Mixed` composition in `npm run studio` to edit the 32-second film. It uses the same 1600 × 1000 format and 30 fps as the short cuts, with one continuous original score.

The agent changes a shared price formatter for checkout. Two receipts show how that edit also reached the shop. The CLI flags the unexpected route, and a diagram connects the changed pages to the tests that visited them. The last scene shows results from the Playwright and e2e demos below.

The edit lives in `src/cuts/Mixed.tsx`. It reuses individual scenes from the short cuts and has a single closing title. The standalone exports remain available.

## Short launch cuts

These three standalone Remotion compositions use 1600 × 1000 video at 30 fps. The MP4 exports include original stereo soundtracks. The on-screen story also works on mute.

| Composition | Duration | Story |
| --- | --- | --- |
| `Scope` | 18s | A coding agent promises a checkout-only fix. Verification reveals that the shared price formatter reached the shop too. |
| `Digit` | 15s | Changing one digit in `toFixed` changes the price formatting on two receipts. |
| `Tests` | 21s | A shared pricing change selects the checkout and shop tests in both Playwright and [e2e](https://github.com/e2e-inc/e2e). |

From `video/` run `npm ci`, then `npm run studio` to preview or `npm run render:cuts` to render all three MP4s in `out/`. Both commands generate the audio in `public/score/` from `score.mjs`. For one cut, run `node score.mjs` followed by `npx remotion render src/index.ts Digit out/Digit.mp4 --crf=16 --concurrency=2`, substituting the composition name as needed.

Edit the compositions in `src/cuts/`. The agent conversation and test display are illustrations. Commands and results follow the static HTML example with the shared price formatter. No third-party footage or music is included.

The test cut shows a three-test Playwright suite and a four-test e2e suite. Both runners passed the two selected tests. Playwright skipped one test for `/about` and e2e skipped two. Each runner needs its own recorded route map and a current diff. See the [Playwright setup](../site/src/content/docs/playwright.md) and [e2e setup](../site/src/content/docs/e2e.md).

## Original launch video

A 47-second launch video for route-impact, written in React with [Remotion](https://www.remotion.dev). 1920×1080, 30 fps, no audio: every scene carries its own caption, so it works muted.

```sh
npm install
npm run studio     # preview and scrub in the browser
npm run render     # writes out/route-impact-launch.mp4
```

The first render downloads a headless Chrome (about 100 MB).

## Terminal walkthrough

The landing page and the terminal walkthrough linked from the README use a 31-second terminal session at 1600×1000. A sidebar lists the steps. Each result fills the screen with a one-line explanation. The final slide shows each supported framework and its tested version.

```sh
npm run render:header
```

That writes three files: `../site/public/assets/demo.mp4` and `../site/public/assets/demo-poster.png` for the landing page, and `../docs/assets/demo.gif` (800×500, 10 fps) as a standalone animated preview.

- What is typed and printed, and when: `src/header/script.ts`.
- Sidebar steps and the result lines: `src/header/Steps.tsx`. Each one starts at a named step of the script, so they stay in sync if the timing changes.
- When the terminal goes full screen, and its two sizes: `src/header/Ink.tsx`.
- The last slide: `src/header/Support.tsx`. The framework list and versions are in `src/header/frameworks.ts`; keep them in step with the table in the main README.
- Look: `src/header/Ink.tsx`.

The logos come from [Simple Icons](https://simpleicons.org) (CC0). The marks belong to their owners and are shown only to say what is supported.

Three alternative looks play the same session without captions: `header-blueprint`, `header-phosphor` and `header-receipt` (`npm run render:headers` renders all four).

The rest of this file describes the longer launch video (`Launch`).

## The story

| # | Scene | File | What happens |
| --- | --- | --- | --- |
| 1 | Hook | `src/scenes/Hook.tsx` | A pull request claims "Only touches /checkout." and gets an LGTM stamp. |
| 2 | Leak | `src/scenes/Leak.tsx` | The same change seen from the pages: the shared Price component also reaches `/shop`. |
| 3 | Title | `src/scenes/Title.tsx` | The name and what it does. |
| 4 | Demo | `src/scenes/Demo.tsx` | Three commands in a terminal: build main, build the branch, `route-impact verify`. It fails and names `/shop`. |
| 5 | How | `src/scenes/How.tsx` | Strip the hashes, drop what is identical, map what is left to pages. |
| 6 | Frameworks | `src/scenes/Frameworks.tsx` | The seven supported build formats. |
| 7 | Tests | `src/scenes/Tests.tsx` | The e2e integration: only tests that visit changed pages run. |
| 8 | Outro | `src/scenes/Outro.tsx` | The pull request again, now verified. Name, tagline, how to try it. |

The terminal output in scene 4 is what the CLI prints for the `price` scenario of `examples/react-router` (the server-bundle lines are left out to fit).

## Changing it

- Scene order, lengths and transitions: `src/Launch.tsx`.
- Colours and fonts: `src/theme.ts`. People's claims are set in the display face (Bricolage Grotesque) on paper; what the build says is set in mono on dark.
- Animation helpers (springs, easing, typing): `src/motion.ts`.
- Every scene is also registered on its own as `scene-<name>`, so you can work on one in the studio.
- The last frame shows `cd examples/nextjs && npm run demo`. Once the package or repo is public, put the install command or URL there (`src/scenes/Outro.tsx`).

Remotion has its own licence: free for individuals and small teams, paid for larger companies. Check https://www.remotion.dev/license before using the video commercially.
