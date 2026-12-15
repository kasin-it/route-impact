import type { AssetChange, DiffResult } from './types.ts';
import type { VerifyResult } from './verify.ts';

export interface Explanation {
  kind:
    | 'shared-source'
    | 'route-added'
    | 'route-removed'
    | 'asset'
    | 'shared-asset'
    | 'prerender'
    | 'computed-style'
    | 'unattributed';
  /** Routes with evidence for this change. Unknown attribution is listed separately. */
  routes: string[];
  indeterminate: string[];
  unexpected: string[];
  files: string[];
  sources: string[];
  rules: string[];
  pages: string[];
  properties: string[];
  role?: AssetChange['role'];
  id?: string;
  change?: AssetChange['change'];
}

/** Group the evidence for one change across routes, without guessing at source files. */
export function explainDiff(diff: DiffResult, verification?: VerifyResult): Explanation[] {
  const unexpected = new Set(verification?.unexpected.map((r) => r.route));
  const groups = new Map<string, Explanation>();
  function group(kind: Explanation['kind'], key: string, route?: string, uncertain = false): Explanation {
    const id = JSON.stringify([kind, key]);
    let g = groups.get(id);
    if (!g) {
      g = {
        kind,
        routes: [],
        indeterminate: [],
        unexpected: [],
        files: [],
        sources: [],
        rules: [],
        pages: [],
        properties: [],
      };
      groups.set(id, g);
    }
    if (route) {
      if (uncertain) g.indeterminate.push(route);
      else {
        g.routes.push(route);
        if (unexpected.has(route)) g.unexpected.push(route);
      }
    }
    return g;
  }
  for (const r of diff.routes) {
    if (r.status === 'added' || r.status === 'removed')
      group(r.status === 'added' ? 'route-added' : 'route-removed', r.route, r.route);
    for (const c of r.changes) {
      const kind = c.role === 'prerender' ? 'prerender' : c.sharedWith.length ? 'shared-asset' : 'asset';
      // Group the several files Next emits for a single prerendered page.
      const key = JSON.stringify([c.page ?? c.id, c.change, c.role]);
      const g = group(kind, key, r.route, c.attribution === 'unknown');
      if (!c.page) g.id = c.id;
      g.role = c.role;
      g.change = c.change;
      g.files.push(c.file);
      if (c.page) g.pages.push(c.page);
      for (const source of c.sources ?? []) {
        if (source.startsWith('(html) ')) continue;
        g.sources.push(source);
        // Bundlers may emit separate copies of the same module in different chunks.
        if (c.attribution !== 'unknown') {
          const module = group('shared-source', source, r.route);
          module.sources.push(source);
          module.files.push(c.file);
        }
      }
      g.rules.push(...(c.rules ?? []));
    }
  }
  for (const page of diff.styles?.pages ?? []) {
    if (page.status !== 'different') continue;
    const g = group('computed-style', page.page, page.route);
    g.pages.push(page.page);
    g.properties.push(...page.properties);
  }
  for (const file of diff.unattributed) {
    const g = group('unattributed', file.id);
    g.id = file.id;
    g.change = file.change;
    g.files.push(file.file);
  }
  const results = [...groups.values()];
  for (const g of results) {
    for (const key of [
      'routes',
      'indeterminate',
      'unexpected',
      'files',
      'sources',
      'rules',
      'pages',
      'properties',
    ] as const) {
      g[key] = [...new Set(g[key])].sort();
    }
  }
  return results
    .filter((g) => g.kind !== 'shared-source' || g.routes.length > 1)
    .sort(
      (a, b) =>
        b.unexpected.length - a.unexpected.length ||
        b.routes.length - a.routes.length ||
        Number(b.kind === 'shared-source') - Number(a.kind === 'shared-source'),
    );
}
