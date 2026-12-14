/**
 * Asset URLs an HTML page references: scripts, stylesheets, modulepreloads,
 * Astro island component/renderer URLs, and quoted paths inside inline scripts.
 */
export function htmlAssetRefs(html: string): string[] {
  const refs = new Set<string>();
  const attr = /\s(?:src|href|component-url|renderer-url|before-hydration-url|data-src)\s*=\s*["']([^"']+)["']/gi;
  for (const m of html.matchAll(attr)) refs.add(m[1]!);
  // Quoted asset paths in inline scripts / import maps, e.g. "/_app/immutable/entry/start.Bx.js".
  for (const m of html.matchAll(/["'`](\/?[\w@\-./]+\.(?:m?js|css))["'`]/g)) refs.add(m[1]!);
  return [...refs].filter((r) => !/^(?:[a-z]+:)?\/\//i.test(r) && !r.startsWith('data:') && !r.startsWith('#'));
}
