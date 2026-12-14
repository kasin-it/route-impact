import type { APIRoute } from 'astro';
import { absolute, docMarkdownPath, getDocs, SITE_NAME, SITE_SUMMARY, textResponse } from '../lib/docs';

// /llms.txt: the entry point for agents (llmstxt.org format).
// An H1, a summary in a blockquote, then links to the Markdown version of every page.
export const GET: APIRoute = async ({ site }) => {
  const docs = await getDocs();
  const link = (path: string) => absolute(path, site);
  return textResponse(`# ${SITE_NAME}

> ${SITE_SUMMARY}

Key facts:

- Binary: \`route-impact\`. Requires Node.js 22.18 or newer. Install: \`npm install --save-dev route-impact\`, then run \`npx route-impact\`. Source: https://github.com/kasin-it/route-impact
- Project mode: \`route-impact init\` once, then \`route-impact verify --expect <route>\`. State lives in the git-ignored \`.route-impact/\` folder.
- Two-folder mode: \`route-impact verify <old-build> <new-build> --expect <route>\`. No setup needed.
- Exit codes: 0 success, 1 verification failed, 2 usage or input error.
- \`--format json\` prints a machine-readable result with \`summary.changed\` and, for verify, \`verify.ok\`.
- Supported: Next.js, SvelteKit, Nuxt, React Router (framework mode), Astro (static output), Angular, static HTML.

## Docs

${docs.map((d) => `- [${d.data.title}](${link(docMarkdownPath(d))}): ${d.data.description}`).join('\n')}

## Optional

- [Home page](${link('/index.md')}): The product page as Markdown, with a short overview
- [All documentation in one file](${link('/llms-full.txt')}): Every page above, concatenated
- [Sitemap](${link('/sitemap.md')}): Every page with a one-sentence summary
`);
};
