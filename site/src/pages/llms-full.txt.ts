import type { APIRoute } from 'astro';
import { absolute, docPath, getDocs, isoDate, SITE_NAME, SITE_SUMMARY, textResponse } from '../lib/docs';

// /llms-full.txt: all documentation in one file.
export const GET: APIRoute = async ({ site }) => {
  const docs = await getDocs();
  const pages = docs.map(
    (d) =>
      `# ${d.data.title}\n\nSource: ${absolute(docPath(d), site)}\nLast updated: ${isoDate(d.data.updated)}\n\n${(d.body ?? '').trim()}`,
  );
  return textResponse(`# ${SITE_NAME}: full documentation\n\n> ${SITE_SUMMARY}\n\n${pages.join('\n\n---\n\n')}\n`);
};
