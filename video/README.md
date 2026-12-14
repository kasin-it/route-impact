# route-impact launch video

A 47-second launch video for route-impact, written in React with [Remotion](https://www.remotion.dev). 1920×1080, 30 fps, no audio: every scene carries its own caption, so it works muted.

```sh
npm install
npm run studio     # preview and scrub in the browser
npm run render     # writes out/route-impact-launch.mp4
```

The first render downloads a headless Chrome (about 100 MB).

## README header

The demo at the top of the main README and on the landing page: a 31-second terminal session, 1600×1000. The steps are listed in a sidebar on the left; while a result comes in, the terminal goes full screen with one line saying what the result means. It ends on a slide with one tile per supported framework and the version it is tested with.

```sh
npm run render:header
```

That writes three files: `../site/public/assets/demo.mp4` and `../site/public/assets/demo-poster.png` for the landing page, and `../docs/assets/demo.gif` (800×500, 10 fps) for the README.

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
