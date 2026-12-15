import { describePage } from './styles/snapshot.ts';
import type { DiffResult, RouteDiff } from './types.ts';

export interface VerifyOptions {
  /** Routes allowed to change. Exact routes (`/checkout`), globs (`/shop/*`, `/docs/**`) or concrete URLs (`/blog/hello` matches `/blog/[slug]`). */
  expect: string[];
  /** Don't fail on routes whose change can't be attributed (default: fail). */
  allowIndeterminate?: boolean;
  /** Fail when an expected route did not change (default: false, only warn). */
  requireChange?: boolean;
  /** Fail when changed files belong to no route (server entry, middleware...). Default: warn only. */
  failOnUnattributed?: boolean;
  /**
   * How the computed-styles check counts, when the diff has one. `also`: a route fails when its
   * files or its styles changed. `only`: a route fails when its styles changed; routes whose
   * styles could not be read are judged by their files.
   */
  styles?: 'also' | 'only';
}

export interface VerifyResult {
  ok: boolean;
  /** Routes that changed but were not expected to. */
  unexpected: RouteDiff[];
  /** Routes whose status is indeterminate and not expected. */
  indeterminate: RouteDiff[];
  /** Expected patterns that matched no changed route. */
  unchangedExpected: string[];
  /** Expected patterns that match no route at all (typo?). */
  unknownExpected: string[];
  messages: string[];
}

function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i]!;
    if (ch === '*' && glob[i + 1] === '*') {
      re += '.*';
      i++;
    } else if (ch === '*') re += '[^/]*';
    else re += ch.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}/?$`);
}

/** Turns a route pattern (`/blog/[slug]`, `/docs/[...rest]`, `/x/[[opt]]`) into a regex for concrete URLs. */
function routePatternRegExp(route: string): RegExp {
  let re = '';
  for (const seg of route.split('/')) {
    if (!seg || /^\([^)]+\)$/.test(seg)) continue;
    // The separator belongs to the optional segment, so /docs/[[...parts]]
    // also matches /docs. Angular and React Router use [...] for splats.
    if (seg === '[...]' || /^\[\[\.\.\.[^\]]+\]\]$/.test(seg)) re += '(?:/.*)?';
    else if (/^\[\.\.\.[^\]]+\]$/.test(seg)) re += '/.+';
    else if (/^\[\[[^\]]+\]\]$/.test(seg)) re += '(?:/[^/]+)?';
    else if (/^\[[^\]]+\]$/.test(seg)) re += '/[^/]+';
    else re += '/' + seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}/?$`);
}

export function routeMatches(expect: string, route: string): boolean {
  if (expect === route) return true;
  if (expect.includes('*') && globToRegExp(expect).test(route)) return true;
  if ((route.includes('[') || route.includes('/(')) && routePatternRegExp(route).test(expect)) return true;
  return false;
}

/** Checks a diff against the routes a change was meant to touch. */
export function verifyDiff(diff: DiffResult, options: VerifyOptions): VerifyResult {
  const isExpected = (route: string) => options.expect.some((e) => routeMatches(e, route));
  const mode = options.styles;
  if (mode && !diff.styles) throw new Error('style verification needs computed styles from both builds');
  const filesChanged = (r: RouteDiff) => r.status === 'changed' || r.status === 'added' || r.status === 'removed';
  // In `only` mode identical styles clear a route, whatever its files say.
  const cleared = (r: RouteDiff) => mode === 'only' && r.styles === 'same';
  const stylesChanged = (r: RouteDiff) => mode !== undefined && r.styles === 'different';
  const changed = (r: RouteDiff) => stylesChanged(r) || (filesChanged(r) && !cleared(r));
  const unexpected = diff.routes.filter((r) => !isExpected(r.route) && changed(r));
  const indeterminate = diff.routes.filter(
    (r) => r.status === 'indeterminate' && !isExpected(r.route) && !cleared(r) && !stylesChanged(r),
  );
  const unknownExpected = options.expect.filter((e) => !diff.routes.some((r) => routeMatches(e, r.route)));
  const unchangedExpected = options.expect.filter(
    (e) => !unknownExpected.includes(e) && !diff.routes.some((r) => changed(r) && routeMatches(e, r.route)),
  );
  const messages: string[] = [];
  for (const r of unexpected) {
    const page = stylesChanged(r)
      ? diff.styles?.pages.find((p) => p.route === r.route && p.status === 'different')
      : undefined;
    messages.push(
      `unexpected change in ${r.route}: ${page ? `computed styles differ on ${describePage(page)}` : (r.reasons[0] ?? r.status)}`,
    );
  }
  for (const r of indeterminate)
    messages.push(
      `${options.allowIndeterminate ? 'warning: ' : ''}cannot rule out a change in ${r.route}: ${r.reasons[0] ?? ''}`,
    );
  for (const e of unknownExpected) messages.push(`warning: expected route ${e} matches no route in the build`);
  for (const e of unchangedExpected)
    messages.push(`${options.requireChange ? '' : 'warning: '}expected ${e} to change, but no change was confirmed`);
  if (diff.unattributed.length) {
    messages.push(
      `${options.failOnUnattributed ? '' : 'warning: '}${diff.unattributed.length} changed file(s) belong to no route: ${diff.unattributed
        .slice(0, 5)
        .map((u) => u.id)
        .join(', ')}${diff.unattributed.length > 5 ? ', …' : ''}`,
    );
  }
  const ok =
    unexpected.length === 0 &&
    (options.allowIndeterminate || indeterminate.length === 0) &&
    (!options.requireChange || unchangedExpected.length === 0) &&
    (!options.failOnUnattributed || diff.unattributed.length === 0);
  return { ok, unexpected, indeterminate, unchangedExpected, unknownExpected, messages };
}
