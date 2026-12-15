import { frameworks } from '../data/frameworks';
import { absolute, frontmatter, lastUpdated, SITE_SUMMARY, type Doc } from './docs';

export const LANDING_TITLE = 'route-impact: see which pages a pull request really changed';
export const LANDING_DESCRIPTION =
  'route-impact compares two production builds of a web app and lists every page whose output changed, and why.';

/** The home page as Markdown, for agents. It carries the same facts as the HTML page. */
export function landingMarkdown(docs: Doc[], site: URL | undefined): string {
  const head = frontmatter({
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
    url: absolute('/', site),
    updated: lastUpdated(docs),
  });
  const strip = (html: string) => html.replace(/<[^>]+>/g, '');
  return `${head}

# route-impact

${SITE_SUMMARY}

## How to run it

Install it with \`npm install --save-dev route-impact\` and run it as \`npx route-impact\`. It needs Node.js 22.18 or newer.

\`\`\`bash
# once, on the main branch: build and save the old version
route-impact init

# on your branch, after your change: build, compare, and name the pages you meant to change
route-impact verify --expect /checkout
\`\`\`

- Exit code 0: only the expected routes changed. Exit code 1: another route changed. Exit code 2: the command could not run.
- The saved build lives in a \`.route-impact/\` folder that git ignores.
- With two build folders, as in CI, no setup is needed: \`route-impact verify <old-build> <new-build> --expect /checkout\`.

## What the output looks like

A change to a component that two pages share, checked with \`--expect /checkout\`:

\`\`\`text
  CHANGED    /checkout
               - client chunk changed: client/assets/Price-[hash].js — also used by /shop
  CHANGED    /shop
               - client chunk changed: client/assets/Price-[hash].js — also used by /checkout
  3 route(s) unchanged

  unexpected change in /shop: client chunk changed: client/assets/Price-[hash].js

✘ verification failed
\`\`\`

## How it knows what changed

1. It reads the build's own records of which files each page loads. It never runs the app.
2. It removes noise: content hashes in file names, build ids and timestamps.
3. It compares page by page. A page changed if any file it loads changed.
4. When it cannot tell whether a page is affected, it reports the page as indeterminate instead of guessing.

## Supported frameworks

| Framework | Tested with | Build folder | Notes |
| --- | --- | --- | --- |
${frameworks.map((f) => `| ${f.name} | ${f.tested} | \`${f.folder}\` | ${strip(f.notes)} |`).join('\n')}

## Documentation

${docs.map((d) => `- [${d.data.title}](${d.id === 'index' ? '/docs' : `/docs/${d.id}`}): ${d.data.description}`).join('\n')}

Every page is also available as Markdown: add \`.md\` to its address, or send \`Accept: text/markdown\`. The index for agents is [/llms.txt](/llms.txt), and all pages in one file are at [/llms-full.txt](/llms-full.txt).
`;
}
