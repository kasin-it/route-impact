import type { APIRoute } from 'astro';
import { absolute, textResponse } from '../lib/docs';

// /robots.txt: everything is public, including to AI crawlers.
export const GET: APIRoute = ({ site }) =>
  textResponse(`User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml', site)}\n`);
