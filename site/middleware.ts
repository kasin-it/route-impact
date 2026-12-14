// Serves Markdown instead of HTML to AI agents, on the same addresses.
//
// This is Vercel Routing Middleware: Vercel runs it in front of the static
// files in dist/. scripts/serve.mjs runs the same function on any Node host.
//
// A request gets Markdown when its Accept header prefers text/markdown, or when
// it comes from a known AI agent and does not ask for HTML. Browsers get HTML.
import { applyMarkdownHeaders, createNotFoundResponse, shouldServeMarkdown } from '@vercel/agent-readability';
import { next } from '@vercel/functions';

export const config = {
  // Pages only: skip assets and anything with a file extension (including .md and .txt).
  matcher: '/((?!_astro/|assets/|.*\\..*).*)',
};

/** `/` → `/index.md`, `/docs/commands/` → `/docs/commands.md`. */
export function markdownPath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '' ? '/index.md' : `${clean}.md`;
}

export default async function middleware(request: Request): Promise<Response> {
  // Both versions live at one address, so caches must keep them apart.
  const pass = () => next({ headers: { Vary: 'Accept' } });
  if (request.method !== 'GET' && request.method !== 'HEAD') return pass();
  if (!shouldServeMarkdown(request).serve) return pass();

  const url = new URL(request.url);
  const page = await fetch(new URL(markdownPath(url.pathname), url.origin));
  if (!page.ok) {
    // A real 404, in Markdown, that tells the agent where to look instead.
    return createNotFoundResponse(url.pathname, {
      baseUrl: url.origin,
      indexUrl: '/llms.txt',
      sitemapUrl: '/sitemap.md',
      fullContentUrl: '/llms-full.txt',
      exampleUrl: '/docs/getting-started',
    });
  }
  const headers = new Headers({ 'Content-Type': 'text/markdown; charset=utf-8' });
  applyMarkdownHeaders(headers, { canonicalUrl: new URL(url.pathname.replace(/\/+$/, '') || '/', url.origin) });
  return new Response(await page.text(), { headers });
}
