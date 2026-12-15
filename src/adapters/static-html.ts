import path from 'node:path';
import type { BuildModel, RouteAsset } from '../types.ts';
import { exists, listFiles } from '../util/fs.ts';
import { createStaticClosure, emptyModel, htmlAssets, pushAll } from './common.ts';
import type { Adapter } from './index.ts';

/** `checkout/index.html` → `/checkout`, `about.html` → `/about`, `index.html` → `/`. */
export function htmlRoute(rel: string): string {
  let r = rel.replace(/\.html$/, '');
  if (r === 'index') return '/';
  r = r.replace(/\/index$/, '');
  return '/' + r;
}

function resolveDist(dir: string, marker?: string): string | undefined {
  for (const candidate of [dir, path.join(dir, 'dist'), path.join(dir, 'build'), path.join(dir, 'out')]) {
    if (!exists(path.join(candidate, 'index.html')) && !listFiles(candidate).some((f) => f.endsWith('.html'))) continue;
    if (marker && !exists(path.join(candidate, marker))) continue;
    return candidate;
  }
  return undefined;
}

/**
 * Any directory of static HTML pages: each `.html` file is a route; its assets
 * are what the HTML references (scripts, stylesheets, preloads, Astro island
 * URLs) plus their static imports.
 */
function loadStatic(framework: string, dir: string, marker?: string): BuildModel {
  const dist = resolveDist(dir, marker)!;
  const model = emptyModel(framework, dist);
  const all = listFiles(dist);
  const staticClosure = createStaticClosure(dist);
  for (const html of all.filter((f) => f.endsWith('.html'))) {
    const assets: RouteAsset[] = [{ file: html, role: 'page' }];
    const refs = htmlAssets(dist, html, '');
    const closure = staticClosure(refs.filter((f) => /\.m?js$/.test(f)));
    pushAll(
      assets,
      refs.filter((f) => f.endsWith('.css')),
      'css',
    );
    pushAll(assets, closure, 'client');
    model.routes.push({ route: htmlRoute(html), kind: 'page', assets });
  }
  if (framework === 'astro') {
    model.notes.push(
      'Astro static output: routes come from the HTML files; server output (`output: "server"`) is not supported yet.',
    );
  }
  return model;
}

export const astroAdapter: Adapter = {
  name: 'astro',
  detect: (dir) => resolveDist(dir, '_astro') !== undefined,
  load: (dir) => loadStatic('astro', dir, '_astro'),
};

export const staticHtmlAdapter: Adapter = {
  name: 'static-html',
  detect: (dir) => resolveDist(dir) !== undefined,
  load: (dir) => loadStatic('static-html', dir),
};
