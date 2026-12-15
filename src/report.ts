import { describePage } from './styles/snapshot.ts';
import type { DiffResult, RouteDiff, RouteStatus } from './types.ts';
import type { VerifyResult } from './verify.ts';

const LABEL: Record<RouteStatus, string> = {
  changed: 'CHANGED',
  indeterminate: 'MAYBE',
  added: 'ADDED',
  removed: 'REMOVED',
  unchanged: 'unchanged',
};

const ORDER: Record<RouteStatus, number> = { changed: 0, added: 1, removed: 2, indeterminate: 3, unchanged: 4 };

/** Lines about the computed styles of a route's pages, when that check ran. */
function styleLines(diff: DiffResult, r: RouteDiff): string[] {
  if (!diff.styles || !r.styles) return [];
  if (r.styles === 'same') return ['computed styles: identical'];
  const pages = diff.styles.pages.filter((p) => p.route === r.route && p.status !== 'same');
  if (!pages.length) return ['computed styles: not checked'];
  return [
    ...pages.slice(0, 3).map((p) => `computed styles: ${describePage(p)}`),
    ...(pages.length > 3 ? [`computed styles: … ${pages.length - 3} more pages`] : []),
  ];
}

function sorted(routes: RouteDiff[]): RouteDiff[] {
  return [...routes].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.route.localeCompare(b.route));
}

export interface TextOptions {
  color?: boolean;
  /** List unchanged routes one per line instead of a count. */
  showUnchanged?: boolean;
  /** Max reasons per route (default 4). */
  maxReasons?: number;
}

/** Plain-text report for the terminal. */
export function formatText(diff: DiffResult, options: TextOptions = {}): string {
  const c = (code: string, s: string) => (options.color ? `\u001b[${code}m${s}\u001b[0m` : s);
  const paint: Record<RouteStatus, (s: string) => string> = {
    changed: (s) => c('33;1', s),
    indeterminate: (s) => c('35', s),
    added: (s) => c('32', s),
    removed: (s) => c('31', s),
    unchanged: (s) => c('2', s),
  };
  const lines: string[] = [];
  lines.push(c('1', `route-impact · ${diff.framework}${diff.frameworkVersion ? ` ${diff.frameworkVersion}` : ''}`));
  lines.push(c('2', `base: ${diff.base}`));
  lines.push(c('2', `head: ${diff.head}`));
  lines.push('');
  const max = options.maxReasons ?? 4;
  for (const r of sorted(diff.routes)) {
    // A route whose files are identical can still render differently (data, a changed server).
    const stylesOnly = r.status === 'unchanged' && r.styles === 'different';
    if (r.status === 'unchanged' && !options.showUnchanged && !stylesOnly) continue;
    const check = r.frameworkCheck === 'disagrees' ? c('31', '  (Next.js route hashes disagree)') : '';
    lines.push(
      `  ${stylesOnly ? c('33;1', 'STYLES'.padEnd(10)) : paint[r.status](LABEL[r.status].padEnd(10))} ${r.route}${check}`,
    );
    if (r.status === 'unchanged' && !stylesOnly) continue;
    for (const reason of r.reasons.slice(0, max)) lines.push(c('2', `               - ${reason}`));
    if (r.reasons.length > max) lines.push(c('2', `               - … ${r.reasons.length - max} more`));
    for (const line of styleLines(diff, r))
      lines.push(c(r.styles === 'different' ? '33' : '2', `               - ${line}`));
  }
  const s = diff.summary;
  const hidden = diff.routes.filter((r) => r.status === 'unchanged' && r.styles !== 'different').length;
  if (!options.showUnchanged && hidden) lines.push(c('2', `  ${hidden} route(s) unchanged`));
  if (diff.unattributed.length) {
    lines.push('');
    lines.push(`  Changed files that belong to no route (${diff.unattributed.length}):`);
    for (const u of diff.unattributed.slice(0, 8)) lines.push(c('2', `               - ${u.change}: ${u.id}`));
    if (diff.unattributed.length > 8) lines.push(c('2', `               - … ${diff.unattributed.length - 8} more`));
  }
  for (const note of [...diff.notes, ...(diff.styles?.notes ?? [])]) lines.push(c('2', `  note: ${note}`));
  lines.push('');
  lines.push(
    `${diff.styles ? 'Build files' : 'Summary'}: ${s.changed.length} changed, ${s.indeterminate.length} indeterminate, ${s.added.length} added, ${s.removed.length} removed, ${s.unchanged} unchanged`,
  );
  if (diff.styles) {
    const st = diff.styles;
    lines.push(
      `Computed styles: ${st.different.length} route(s) differ, ${st.same.length} identical, ${st.unknown.length} not checked (${st.pages.length} pages opened)`,
    );
  }
  return lines.join('\n');
}

/** Markdown report, e.g. for a pull request comment. */
export function formatMarkdown(diff: DiffResult, verify?: VerifyResult): string {
  const s = diff.summary;
  const lines: string[] = [];
  lines.push(`### Route impact (${diff.framework}${diff.frameworkVersion ? ` ${diff.frameworkVersion}` : ''})`);
  lines.push('');
  if (verify) {
    lines.push(verify.ok ? '✅ Verification passed.' : '❌ Verification failed.');
    for (const m of verify.messages) lines.push(`- ${m}`);
    lines.push('');
  }
  lines.push(
    `${s.changed.length} changed · ${s.indeterminate.length} indeterminate · ${s.added.length} added · ${s.removed.length} removed · ${s.unchanged} unchanged`,
  );
  lines.push('');
  const shown = sorted(diff.routes).filter((r) => r.status !== 'unchanged' || r.styles === 'different');
  if (diff.styles) {
    lines.push(
      `Computed styles: ${diff.styles.different.length} route(s) differ · ${diff.styles.same.length} identical · ${diff.styles.unknown.length} not checked`,
    );
    lines.push('');
  }
  if (shown.length) {
    lines.push('| Route | Status | Why |');
    lines.push('| --- | --- | --- |');
    for (const r of shown) {
      const why = [...r.reasons.slice(0, 3), ...styleLines(diff, r).slice(0, 2)]
        .map((x) => x.replace(/\|/g, '\\|'))
        .join('<br>');
      lines.push(
        `| \`${r.route}\` | ${r.status === 'unchanged' ? 'styles' : LABEL[r.status].toLowerCase()} | ${why} |`,
      );
    }
    lines.push('');
  }
  if (diff.unattributed.length) {
    lines.push('<details><summary>Changed files that belong to no route</summary>');
    lines.push('');
    for (const u of diff.unattributed) lines.push(`- ${u.change}: \`${u.id}\``);
    lines.push('');
    lines.push('</details>');
  }
  for (const n of [...diff.notes, ...(diff.styles?.notes ?? [])]) lines.push(`> ${n}`);
  return lines.join('\n');
}
