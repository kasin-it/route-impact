import { getCollection, type CollectionEntry } from 'astro:content';

export type Doc = CollectionEntry<'docs'>;

export const SITE_NAME = 'route-impact';
export const SITE_SUMMARY =
  'route-impact is a command-line tool and JavaScript library that compares two production builds of a web app and reports which routes (pages) changed, and why. ' +
  'Use it to check that a pull request changed only the routes it was meant to change.';

/** All documentation pages, in navigation order. */
export async function getDocs(): Promise<Doc[]> {
  return (await getCollection('docs')).sort((a, b) => a.data.order - b.data.order);
}

/** The page's path on the site: `/docs` for the overview, `/docs/<name>` for the rest. */
export const docPath = (doc: Doc) => (doc.id === 'index' ? '/docs' : `/docs/${doc.id}`);

/** The path of the page's Markdown version. */
export const docMarkdownPath = (doc: Doc) => `${docPath(doc)}.md`;

export const absolute = (path: string, site: URL | undefined) => new URL(path, site).href;

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** The latest `updated` date across the docs. */
export const lastUpdated = (docs: Doc[]) => new Date(Math.max(...docs.map((d) => d.data.updated.getTime())));

/** YAML frontmatter that agents use for attribution and to judge staleness. */
export function frontmatter(fields: { title: string; description: string; url: string; updated: Date }): string {
  const quote = (s: string) => JSON.stringify(s);
  return [
    '---',
    `title: ${quote(fields.title)}`,
    `description: ${quote(fields.description)}`,
    `canonical_url: ${fields.url}`,
    `last_updated: ${isoDate(fields.updated)}`,
    '---',
  ].join('\n');
}

/** A documentation page as a standalone Markdown document. */
export function docMarkdown(doc: Doc, site: URL | undefined): string {
  const head = frontmatter({
    title: doc.data.title,
    description: doc.data.description,
    url: absolute(docPath(doc), site),
    updated: doc.data.updated,
  });
  return `${head}\n\n# ${doc.data.title}\n\n${(doc.body ?? '').trim()}\n`;
}

export const markdownResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
export const textResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
export const xmlResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
