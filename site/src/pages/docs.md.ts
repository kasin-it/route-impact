import type { APIRoute } from 'astro';
import { docMarkdown, getDocs, markdownResponse } from '../lib/docs';

// /docs.md: the documentation overview as Markdown.
export const GET: APIRoute = async ({ site }) => {
  const overview = (await getDocs()).find((d) => d.id === 'index')!;
  return markdownResponse(docMarkdown(overview, site));
};
