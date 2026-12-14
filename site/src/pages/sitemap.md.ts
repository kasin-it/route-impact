import type { APIRoute } from 'astro';
import { absolute, docPath, getDocs, isoDate, markdownResponse } from '../lib/docs';
import { LANDING_DESCRIPTION } from '../lib/landing';

// /sitemap.md: every page with a one-sentence summary, for agents that do not parse XML.
export const GET: APIRoute = async ({ site }) => {
  const docs = await getDocs();
  return markdownResponse(`# Sitemap

## Site

- [Home](${absolute('/', site)}): ${LANDING_DESCRIPTION}

## Documentation

${docs.map((d) => `- [${d.data.title}](${absolute(docPath(d), site)}): ${d.data.description} Updated ${isoDate(d.data.updated)}.`).join('\n')}

## For agents

- [llms.txt](${absolute('/llms.txt', site)}): Index of the documentation with links to Markdown versions
- [llms-full.txt](${absolute('/llms-full.txt', site)}): All documentation in one file

Every page above is available as Markdown: add \`.md\` to its address (\`/index.md\` for the home page), or send \`Accept: text/markdown\`.
`);
};
