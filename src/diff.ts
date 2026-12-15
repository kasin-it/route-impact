import fs from 'node:fs';
import path from 'node:path';
import { cssImpact, mentionsName, type CssImpact } from './css.ts';
import type { AssetChange, AssetRole, BuildModel, DiffResult, OpaqueBundle, RouteAsset, RouteDiff } from './types.ts';
import { changedSources, normalizeBuild, type FileFacts, type NormalizedBuild } from './normalize.ts';

interface RouteEntry {
  id: string;
  /** The file's own id, used to look up which routes load it (differs from `id` for paired anonymous files). */
  usageId: string;
  hash: string;
  file: string;
  role: AssetRole;
  segment?: string;
  page?: string;
  anonymous: boolean;
}

/**
 * Files without a stable name (content-hashed names only) get an id from
 * their content, so a modified one shows up as one removed and one added.
 * When a route lost exactly one and gained exactly one such file of the same
 * kind and role, treat it as one modified file and compare the two directly.
 */
function pairAnonymous(
  ea: Map<string, RouteEntry>,
  eb: Map<string, RouteEntry>,
  na: NormalizedBuild,
  nb: NormalizedBuild,
): void {
  const group = (e: RouteEntry) => `${e.id.split('@')[0]}|${e.role}|${e.segment ?? ''}`;
  const removed = new Map<string, RouteEntry[]>();
  const added = new Map<string, RouteEntry[]>();
  for (const [id, e] of ea)
    if (e.anonymous && !eb.has(id)) removed.set(group(e), [...(removed.get(group(e)) ?? []), e]);
  for (const [id, e] of eb) if (e.anonymous && !ea.has(id)) added.set(group(e), [...(added.get(group(e)) ?? []), e]);
  for (const [g, rs] of removed) {
    const as = added.get(g);
    if (rs.length !== 1 || as?.length !== 1) continue;
    const r = rs[0]!;
    const a = as[0]!;
    const pairedId = `${r.id.split('@')[0]} (${path.posix.basename(a.file)})`;
    ea.delete(r.id);
    eb.delete(a.id);
    ea.set(pairedId, { ...r, id: pairedId });
    eb.set(pairedId, { ...a, id: pairedId });
  }
  void na;
  void nb;
}

/** Role precedence when the same file reaches a route by several paths. */
const ROLE_RANK: Record<AssetRole, number> = {
  page: 0,
  layout: 1,
  css: 2,
  client: 3,
  server: 4,
  runtime: 5,
  prerender: 6,
};

function routeEntries(nb: NormalizedBuild, assets: RouteAsset[]): Map<string, RouteEntry> {
  const out = new Map<string, RouteEntry>();
  for (const asset of assets) {
    const facts = nb.files.get(asset.file);
    if (!facts) continue;
    const prev = out.get(facts.id);
    if (prev && ROLE_RANK[prev.role] <= ROLE_RANK[asset.role]) continue;
    out.set(facts.id, {
      id: facts.id,
      usageId: facts.id,
      hash: facts.hash,
      file: facts.rel,
      role: asset.role,
      segment: asset.segment,
      page: asset.page,
      anonymous: facts.anonymous,
    });
  }
  return out;
}

function usage(nb: NormalizedBuild): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const r of nb.model.routes) {
    for (const asset of r.assets) {
      const id = nb.files.get(asset.file)?.id;
      if (id === undefined) continue;
      const set = out.get(id) ?? new Set<string>();
      set.add(r.route);
      out.set(id, set);
    }
  }
  return out;
}

const ROLE_LABEL: Record<AssetRole, string> = {
  page: 'page code',
  layout: 'layout',
  runtime: 'framework runtime',
  client: 'client chunk',
  css: 'stylesheet',
  server: 'server code',
  prerender: 'prerendered output',
};

function describe(c: AssetChange, totalRoutes: number): string {
  const what = `${ROLE_LABEL[c.role]} ${c.segment && c.role === 'layout' ? `${c.segment} ` : ''}${c.change === 'modified' ? 'changed' : c.change}: ${c.id}`;
  const parts = [what];
  const html = c.sources?.filter((x) => x.startsWith('(html) ')).map((x) => x.slice(7));
  const mods = c.sources?.filter((x) => !x.startsWith('(html) '));
  if (html?.length) parts.push(`${html.join(', ')} changed`);
  if (mods?.length) parts.push(`modules: ${mods.slice(0, 5).join(', ')}${mods.length > 5 ? ', …' : ''}`);
  if (c.rules?.length) parts.push(`rules: ${c.rules.slice(0, 5).join(', ')}${c.rules.length > 5 ? ', …' : ''}`);
  if (c.global && totalRoutes > 1) parts.push('used by every route');
  else if (c.sharedWith.length) {
    const shown = c.sharedWith.slice(0, 6).join(', ');
    parts.push(`also used by ${shown}${c.sharedWith.length > 6 ? ` (+${c.sharedWith.length - 6} more)` : ''}`);
  }
  if (c.attribution === 'region') parts.push('attributed from module markers in a shared bundle');
  if (c.attribution === 'unknown') parts.push('shared bundle: cannot tell which routes this module affects');
  return parts.join(' — ');
}

export interface DiffOptions {
  /** Labels for the report; default to the build roots. */
  baseLabel?: string;
  headLabel?: string;
  /**
   * Count a changed stylesheet for every route that loads it. By default a route is
   * left out when it does not mention the class names of the rules that changed.
   */
  strictCss?: boolean;
}

/** Files searched for class names: code and markup, not images or fonts. */
const SEARCHED = /\.(?:m?js|cjs|html?|rsc|json|css|txt|body|svg)$/;

/** Compares two builds of the same app and reports, per route, whether its output changed and why. */
export function diffBuilds(base: BuildModel, head: BuildModel, options: DiffOptions = {}): DiffResult {
  return diffNormalizedBuilds(normalizeBuild(base), normalizeBuild(head), options);
}

export function diffNormalizedBuilds(na: NormalizedBuild, nb: NormalizedBuild, options: DiffOptions = {}): DiffResult {
  const base = na.model;
  const head = nb.model;
  const usageA = usage(na);
  const usageB = usage(nb);
  const opaqueA = new Map(base.opaque.map((o) => [o.file, o]));
  const opaqueB = new Map(head.opaque.map((o) => [o.file, o]));
  const routesA = new Map(base.routes.map((r) => [r.route, r]));
  const routesB = new Map(head.routes.map((r) => [r.route, r]));
  const allRoutes = [...new Set([...routesA.keys(), ...routesB.keys()])].sort(compareRoutes);
  const regionCache = new Map<string, string[] | undefined>();

  const sourcesFor = (relA: string, relB: string): string[] | undefined => {
    const key = `${relA}\0${relB}`;
    if (!regionCache.has(key)) regionCache.set(key, changedSources(na, relA, nb, relB));
    return regionCache.get(key);
  };

  // Stylesheets shared by many routes: compare rule by rule, then keep the change only for
  // routes whose own files mention the class names of the changed rules.
  const impacts = new Map<string, CssImpact>();
  const impactFor = (relA: string, relB: string): CssImpact => {
    const key = `${relA}\0${relB}`;
    let impact = impacts.get(key);
    if (!impact) impacts.set(key, (impact = cssImpact(na.text(relA) ?? '', nb.text(relB) ?? '')));
    return impact;
  };
  const requiredNames = new Map<CssImpact, Set<string>>();
  const found = new Map<string, Set<string>>();
  const namesIn = (root: string, file: string, impact: CssImpact, key: string): Set<string> => {
    const cacheKey = `${root}\0${file}\0${key}`;
    let hit = found.get(cacheKey);
    if (hit) return hit;
    hit = new Set<string>();
    found.set(cacheKey, hit);
    if (!SEARCHED.test(file)) return hit;
    let text: string;
    try {
      text = fs.readFileSync(path.join(root, file), 'utf8');
    } catch {
      return hit;
    }
    let names = requiredNames.get(impact);
    if (!names) requiredNames.set(impact, (names = new Set(impact.requires.flat())));
    for (const name of names) if (mentionsName(text, name)) hit.add(name);
    return hit;
  };
  const usesChangedRules = (
    impact: CssImpact,
    key: string,
    sides: Array<{ root: string; assets: RouteAsset[]; skip: string; opaque: Map<string, OpaqueBundle> }>,
  ): boolean => {
    if (!impact.requires.length) return false;
    const present = new Set<string>();
    for (const side of sides) {
      for (const asset of side.assets) {
        // The stylesheet itself always names its own classes; a shared server bundle names every route's.
        if (asset.file === side.skip || side.opaque.has(asset.file)) continue;
        const count = present.size;
        for (const name of namesIn(side.root, asset.file, impact, key)) present.add(name);
        // A single matching rule is enough, even on routes with thousands of prerenders.
        if (present.size > count && impact.requires.some((names) => names.every((n) => present.has(n)))) return true;
      }
    }
    return false;
  };
  // Stylesheet changes held back from routes that do not mention the changed rules. When no
  // route at all mentions them, the names come from somewhere the build does not show (content
  // loaded at run time), and the change is given back to every route that loads the stylesheet.
  const heldBack = new Map<
    string,
    { rules: string[]; used: boolean; from: Array<{ changes: AssetChange[]; change: AssetChange }> }
  >();
  const hold = (id: string, rules: string[]) => {
    let entry = heldBack.get(id);
    if (!entry) heldBack.set(id, (entry = { rules, used: false, from: [] }));
    return entry;
  };

  const routes: RouteDiff[] = [];
  const open: Array<{ route: string; assets: RouteAsset[]; changes: AssetChange[] }> = [];
  for (const route of allRoutes) {
    const ra = routesA.get(route);
    const rb = routesB.get(route);
    if (!ra || !rb) {
      routes.push({
        route,
        ...(ra ? { baseHash: na.routeHashes[route] } : { headHash: nb.routeHashes[route] }),
        status: ra ? 'removed' : 'added',
        reasons: [ra ? 'route no longer exists in the head build' : 'new route in the head build'],
        changes: [],
      });
      continue;
    }
    const baseHash = na.routeHashes[route];
    const headHash = nb.routeHashes[route];
    if (baseHash && baseHash === headHash) {
      routes.push({ route, baseHash, headHash, status: 'unchanged', reasons: [], changes: [] });
      continue;
    }
    const ea = routeEntries(na, ra.assets);
    const eb = routeEntries(nb, rb.assets);
    pairAnonymous(ea, eb, na, nb);
    const changes: AssetChange[] = [];
    for (const id of new Set([...ea.keys(), ...eb.keys()])) {
      const a = ea.get(id);
      const b = eb.get(id);
      if (a && b && a.hash === b.hash) continue;
      const ref = (b ?? a)!;
      const useMap = b ? usageB : usageA;
      const users = useMap.get(b ? b.usageId : a!.usageId) ?? new Set<string>();
      const total = b ? head.routes.length : base.routes.length;
      const change: AssetChange = {
        id,
        file: ref.file,
        role: ref.role,
        segment: ref.segment,
        ...(ref.page ? { page: ref.page } : {}),
        change: a && b ? 'modified' : b ? 'added' : 'removed',
        sharedWith: [...users].filter((u) => u !== route).sort(compareRoutes),
        global: users.size === total,
      };
      if (!options.strictCss && a && b && b.file.endsWith('.css')) {
        const impact = impactFor(a.file, b.file);
        if (!impact.global) {
          const sides = [
            { root: base.root, assets: ra.assets, skip: a.file, opaque: opaqueA },
            { root: head.root, assets: rb.assets, skip: b.file, opaque: opaqueB },
          ];
          const entry = hold(id, impact.rules);
          change.rules = impact.rules;
          if (!usesChangedRules(impact, `${a.file}\0${b.file}`, sides)) {
            entry.from.push({ changes, change });
            continue;
          }
          entry.used = true;
        }
      }
      const opaque: OpaqueBundle | undefined = (b ? opaqueB : opaqueA).get(ref.file);
      const regions = a && b ? sourcesFor(a.file, b.file) : undefined;
      if (regions?.length) change.sources = regions;
      if (opaque) {
        const verdict = attributeOpaque(route, regions, opaque);
        if (verdict === 'not-this-route') continue;
        change.attribution = verdict;
      }
      changes.push(change);
    }
    open.push({ route, assets: rb.assets, changes });
  }
  for (const entry of heldBack.values()) {
    if (!entry.used) for (const held of entry.from) held.changes.push(held.change);
  }
  for (const { route, assets, changes } of open) {
    changes.sort((x, y) => ROLE_RANK[x.role] - ROLE_RANK[y.role] || x.id.localeCompare(y.id));
    const definite = changes.filter((c) => c.attribution !== 'unknown');
    const status = definite.length ? 'changed' : changes.length ? 'indeterminate' : 'unchanged';
    const total = head.routes.length;
    // A dynamic route can have hundreds of prerendered pages: name the pages, not every file.
    const pages = [...new Set(changes.flatMap((c) => (c.page ? [c.page] : [])))].sort(compareRoutes);
    const reasons = changes.filter((c) => !c.page).map((c) => describe(c, total));
    if (pages.length) {
      const all = new Set(assets.flatMap((x) => (x.page ? [x.page] : []))).size;
      reasons.push(
        `prerendered pages changed (${pages.length} of ${Math.max(all, pages.length)}): ${pages.slice(0, 6).join(', ')}${pages.length > 6 ? `, … ${pages.length - 6} more` : ''}`,
      );
    }
    if (status === 'changed' && definite.every((c) => c.role === 'prerender')) {
      reasons.unshift('only prerendered output changed (build-time data or rendering), no code change');
    }
    routes.push({
      route,
      baseHash: na.routeHashes[route],
      headHash: nb.routeHashes[route],
      status,
      reasons,
      changes,
      ...(pages.length ? { pages } : {}),
    });
  }

  routes.sort((x, y) => compareRoutes(x.route, y.route));

  // Cross-check with the framework's own per-route hashes when both builds have them.
  if (base.frameworkRouteHashes && head.frameworkRouteHashes) {
    for (const r of routes) {
      const ha = base.frameworkRouteHashes[r.route];
      const hb = head.frameworkRouteHashes[r.route];
      if (ha === undefined || hb === undefined || r.status === 'added' || r.status === 'removed') continue;
      const frameworkChanged = ha !== hb;
      const ours = r.status !== 'unchanged';
      r.frameworkCheck = frameworkChanged === ours ? 'agrees' : 'disagrees';
    }
  }

  const unattributed = unattributedChanges(na, nb, usageA, usageB);
  const summary = {
    changed: routes.filter((r) => r.status === 'changed').map((r) => r.route),
    indeterminate: routes.filter((r) => r.status === 'indeterminate').map((r) => r.route),
    added: routes.filter((r) => r.status === 'added').map((r) => r.route),
    removed: routes.filter((r) => r.status === 'removed').map((r) => r.route),
    unchanged: routes.filter((r) => r.status === 'unchanged').length,
  };
  const notes = [...new Set([...base.notes, ...head.notes])];
  for (const [id, entry] of heldBack) {
    if (!entry.from.length) continue;
    const rules = `${entry.rules.slice(0, 4).join(', ')}${entry.rules.length > 4 ? ', …' : ''}`;
    const count = `${entry.from.length} route${entry.from.length === 1 ? '' : 's'}`;
    notes.push(
      entry.used
        ? `${id} changed${rules ? ` (${rules})` : ''}; ${count} that load it do not use the changed rules and are not counted. Pass --strict-css to count them.`
        : `${id} changed${rules ? ` (${rules})` : ''}, and no route's files mention the changed rules, so every route that loads it is counted.`,
    );
  }
  if (base.projectDir && head.projectDir && base.projectDir !== head.projectDir) {
    notes.push(
      head.bundler === 'webpack'
        ? `base and head were built in different directories (${base.projectDir} vs ${head.projectDir}); webpack module ids depend on the absolute path, so unrelated routes can show as changed. Build both at the same path (e.g. one CI workspace, or a git worktree at a fixed path).`
        : `base and head were built in different directories (${base.projectDir} vs ${head.projectDir}); if unexpected routes changed, check that both builds used the same workspace root and env.`,
    );
  }
  if (base.frameworkVersion && head.frameworkVersion && base.frameworkVersion !== head.frameworkVersion) {
    notes.push(
      `framework version differs: ${base.frameworkVersion} → ${head.frameworkVersion}; expect widespread changes`,
    );
  }
  return {
    schema: 'route-impact/diff-1',
    framework: head.framework,
    frameworkVersion: head.frameworkVersion,
    base: options.baseLabel ?? base.root,
    head: options.headLabel ?? head.root,
    routes,
    unattributed,
    summary,
    notes,
  };
}

/**
 * Decides whether a changed shared bundle affects `route`, using the source
 * modules that changed inside it.
 */
function attributeOpaque(
  route: string,
  regions: string[] | undefined,
  opaque: OpaqueBundle,
): 'region' | 'unknown' | 'not-this-route' {
  // No module markers, or the change sits outside every module block (bundle glue): can't attribute.
  if (!regions || regions.length === 0 || !opaque.sourceRoutes) return 'unknown';
  let unknown = false;
  for (const source of regions) {
    const users = lookupSource(opaque.sourceRoutes, source);
    if (!users) unknown = true;
    else if (users.includes(route)) return 'region';
  }
  return unknown ? 'unknown' : 'not-this-route';
}

function lookupSource(map: Record<string, string[]>, source: string): string[] | undefined {
  if (map[source]) return map[source];
  // Marker paths may be relative to another root (`app/x.jsx` vs `../app/x.jsx`) and keys may omit extensions.
  const strip = (p: string) => p.replace(/^(?:\.\.?\/)+/, '').replace(/\.(?:[mc]?[jt]sx?|vue|svelte)$/, '');
  const clean = strip(source);
  for (const [k, v] of Object.entries(map)) {
    if (k.startsWith('stem:')) continue;
    const kc = strip(k);
    if (kc === clean || kc.endsWith('/' + clean) || clean.endsWith('/' + kc)) return v;
  }
  // Shared modules: match the client chunk named after the module (`Price.jsx` → `Price-<hash>.js`).
  const stem = clean.split('/').pop()!;
  return map[`stem:${stem}`];
}

function unattributedChanges(
  na: NormalizedBuild,
  nb: NormalizedBuild,
  usageA: Map<string, Set<string>>,
  usageB: Map<string, Set<string>>,
): DiffResult['unattributed'] {
  const out: DiffResult['unattributed'] = [];
  const seen = new Set<string>();
  const consider = (id: string, a: FileFacts | undefined, b: FileFacts | undefined) => {
    if (seen.has(id)) return;
    seen.add(id);
    if (usageA.has(id) || usageB.has(id)) return;
    if (a && b && a.hash === b.hash) return;
    out.push({ id, file: (b ?? a)!.rel, change: a && b ? 'modified' : b ? 'added' : 'removed' });
  };
  for (const [id, b] of nb.byId) consider(id, na.byId.get(id), b);
  for (const [id, a] of na.byId) consider(id, a, nb.byId.get(id));
  return out.sort((x, y) => x.id.localeCompare(y.id));
}

export function compareRoutes(a: string, b: string): number {
  return a.localeCompare(b, 'en');
}
