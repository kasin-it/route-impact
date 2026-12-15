import type { APIRoute } from 'astro';
import { absolute, docPath, getDocs, isoDate, xmlResponse } from '../../lib/docs';

// /docs/sitemap.xml: every documentation page with the date it last changed.
export const GET: APIRoute = async ({ site }) => {
  const urls = (await getDocs()).map(
    (d) =>
      `  <url>\n    <loc>${absolute(docPath(d), site)}</loc>\n    <lastmod>${isoDate(d.data.updated)}</lastmod>\n  </url>`,
  );
  return xmlResponse(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  );
};
