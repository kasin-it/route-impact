import type { APIRoute } from 'astro';
import { absolute, getDocs, isoDate, lastUpdated, xmlResponse } from '../lib/docs';

// /sitemap.xml: an index of the two sitemaps (site pages, documentation).
export const GET: APIRoute = async ({ site }) => {
  const updated = isoDate(lastUpdated(await getDocs()));
  const entry = (path: string) =>
    `  <sitemap>\n    <loc>${absolute(path, site)}</loc>\n    <lastmod>${updated}</lastmod>\n  </sitemap>`;
  return xmlResponse(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entry('/sitemap-pages.xml')}\n${entry('/docs/sitemap.xml')}\n</sitemapindex>\n`,
  );
};
