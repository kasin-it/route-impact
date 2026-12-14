import type { APIRoute } from 'astro';
import { absolute, getDocs, isoDate, lastUpdated, xmlResponse } from '../lib/docs';

// /sitemap-pages.xml: the pages outside the documentation.
export const GET: APIRoute = async ({ site }) => {
  const updated = isoDate(lastUpdated(await getDocs()));
  return xmlResponse(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${absolute('/', site)}</loc>\n    <lastmod>${updated}</lastmod>\n  </url>\n</urlset>\n`,
  );
};
