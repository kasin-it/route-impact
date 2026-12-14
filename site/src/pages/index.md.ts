import type { APIRoute } from 'astro';
import { getDocs, markdownResponse } from '../lib/docs';
import { landingMarkdown } from '../lib/landing';

// /index.md: the home page as Markdown.
export const GET: APIRoute = async ({ site }) => markdownResponse(landingMarkdown(await getDocs(), site));
