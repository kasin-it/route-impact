/**
 * Works out which pages a change to a shared stylesheet can reach.
 *
 * Utility-class tools (Tailwind, UnoCSS) keep every class of the app in one
 * stylesheet that all pages load, so adding one class to one component changes a
 * file "used by every route". Comparing the two versions rule by rule tells which
 * rules really changed, and a rule only matters to a page that mentions the class
 * names in its selector.
 *
 * The answer errs on the side of "every page": anything that is not a plain
 * class or attribute rule (element selectors, `@font-face`, reordered rules…)
 * makes the change global.
 */

export interface CssImpact {
  /** True when the change can reach any page that loads the stylesheet. */
  global: boolean;
  /**
   * When not global: a page is affected if, for at least one entry, it mentions
   * every name in that entry (class names, attribute names, custom properties).
   */
  requires: string[][];
  /** Labels of the changed rules, for the report. */
  rules: string[];
}

interface Block {
  prelude: string;
  declarations: string[];
  blocks: Block[];
}

interface Rule {
  key: string;
  /** Selector alternatives of this rule and of the rules it is nested in, innermost last. */
  chain: string[][];
  declarations: string[];
  /** At-rules that define something by name: `@keyframes spin`, `@property --x`. */
  defines?: { kind: 'keyframes' | 'property'; name: string };
  /** At-rules and statements whose effect cannot be tied to a selector. */
  opaque?: boolean;
  label: string;
}

/** At-rules that only wrap other rules. */
const GROUPING = new Set(['media', 'supports', 'layer', 'container', 'scope', 'starting-style', 'document']);

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Parses a run of CSS into declarations and nested blocks. Tolerates anything; never throws. */
function parseBlock(css: string, start: number): { block: Block; end: number } {
  const block: Block = { prelude: '', declarations: [], blocks: [] };
  let i = start;
  let chunk = '';
  let paren = 0;
  const flush = () => {
    const text = chunk.trim();
    if (text) block.declarations.push(text);
    chunk = '';
  };
  while (i < css.length) {
    const ch = css[i]!;
    if (ch === '"' || ch === "'") {
      const close = closeQuote(css, i);
      chunk += css.slice(i, close + 1);
      i = close + 1;
      continue;
    }
    if (ch === '\\') {
      chunk += css.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === '(') paren++;
    if (ch === ')') paren = Math.max(0, paren - 1);
    if (paren === 0) {
      if (ch === ';') {
        flush();
        i++;
        continue;
      }
      if (ch === '{') {
        const inner = parseBlock(css, i + 1);
        inner.block.prelude = chunk.trim().replace(/\s+/g, ' ');
        block.blocks.push(inner.block);
        chunk = '';
        i = inner.end;
        continue;
      }
      if (ch === '}') {
        flush();
        return { block, end: i + 1 };
      }
    }
    chunk += ch;
    i++;
  }
  flush();
  return { block, end: i };
}

function closeQuote(css: string, open: number): number {
  const quote = css[open];
  for (let i = open + 1; i < css.length; i++) {
    if (css[i] === '\\') i++;
    else if (css[i] === quote) return i;
  }
  return css.length - 1;
}

/** Splits on commas that are not inside brackets, parentheses or strings. */
function splitTop(text: string, separator = ','): string[] {
  const out: string[] = [];
  let depth = 0;
  let part = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '\\') {
      part += text.slice(i, i + 2);
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const close = closeQuote(text, i);
      part += text.slice(i, close + 1);
      i = close;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === separator && depth === 0) {
      out.push(part.trim());
      part = '';
      continue;
    }
    part += ch;
  }
  if (part.trim()) out.push(part.trim());
  return out;
}

function flatten(block: Block, context: string, chain: string[][], into: Rule[]): void {
  for (const statement of block.declarations) {
    if (statement.startsWith('@'))
      into.push({
        key: `${context}|${statement}`,
        chain: [],
        declarations: [],
        opaque: true,
        label: statement.slice(0, 40),
      });
  }
  for (const child of block.blocks) {
    const at = /^@([\w-]+)\s*(.*)$/.exec(child.prelude);
    if (at) {
      const name = at[1]!.toLowerCase();
      if (GROUPING.has(name)) {
        const inner = `${context}|${child.prelude}`;
        // Declarations directly inside a grouping rule belong to the enclosing style rule (CSS nesting).
        const own = child.declarations.filter((d) => !d.startsWith('@'));
        if (own.length && chain.length) {
          into.push({
            key: `${inner}|${chain.map((c) => c.join(',')).join(' ')}`,
            chain,
            declarations: own,
            label: chain[chain.length - 1]!.join(', '),
          });
        }
        flatten(
          { prelude: '', declarations: child.declarations.filter((d) => d.startsWith('@')), blocks: child.blocks },
          inner,
          chain,
          into,
        );
        continue;
      }
      const body = serialize(child);
      const keyframes = /(?:^|-)keyframes$/.test(name);
      const defines = keyframes
        ? { kind: 'keyframes' as const, name: at[2]!.trim().replace(/^["']|["']$/g, '') }
        : name === 'property'
          ? { kind: 'property' as const, name: at[2]!.trim() }
          : undefined;
      into.push({
        key: `${context}|${child.prelude}`,
        chain: [],
        declarations: [body],
        defines,
        opaque: !defines,
        label: child.prelude.slice(0, 40),
      });
      continue;
    }
    const selectors = splitTop(child.prelude);
    const inner = [...chain, selectors];
    const own = child.declarations.filter((d) => !d.startsWith('@'));
    // One entry per selector of a list, so `.a, .b` gaining `.c` reads as "`.c` was added".
    const outer = chain.map((c) => c.join(',')).join(' ');
    for (const selector of selectors) {
      into.push({
        key: `${context}|${outer} ${selector}`,
        chain: [...chain, [selector]],
        declarations: own,
        label: selector.slice(0, 60),
      });
    }
    flatten(
      { prelude: '', declarations: child.declarations.filter((d) => d.startsWith('@')), blocks: child.blocks },
      context,
      inner,
      into,
    );
  }
}

function serialize(block: Block): string {
  return `${block.declarations.join(';')}${block.blocks.map((b) => `${b.prelude}{${serialize(b)}}`).join('')}`;
}

function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  flatten(parseBlock(stripComments(css), 0).block, '', [], rules);
  return rules;
}

function unescapeName(name: string): string {
  return name.replace(/\\([0-9a-fA-F]{1,6})\s?|\\([\s\S])/g, (_, hex: string | undefined, ch: string | undefined) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : ch!,
  );
}

/** Removes `:not(…)`, `:is(…)`, `:where(…)`, `:has(…)` and the like: names inside them are not required for a match. */
function dropFunctions(selector: string): string {
  let out = '';
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i]!;
    if (ch === '\\') {
      out += selector.slice(i, i + 2);
      i++;
      continue;
    }
    if (ch === '[') {
      // Attribute selectors are kept whole; they may contain parentheses in quoted values.
      let depth = 0;
      let j = i;
      for (; j < selector.length; j++) {
        if (selector[j] === '\\') j++;
        else if (selector[j] === '"' || selector[j] === "'") j = closeQuote(selector, j);
        else if (selector[j] === '[') depth++;
        else if (selector[j] === ']' && --depth === 0) break;
      }
      out += selector.slice(i, j + 1);
      i = j;
      continue;
    }
    if (ch === '(') {
      let depth = 0;
      let j = i;
      for (; j < selector.length; j++) {
        if (selector[j] === '\\') j++;
        else if (selector[j] === '"' || selector[j] === "'") j = closeQuote(selector, j);
        else if (selector[j] === '(') depth++;
        else if (selector[j] === ')' && --depth === 0) break;
      }
      i = j;
      continue;
    }
    out += ch;
  }
  return out;
}

const NAME = String.raw`(?:\\[0-9a-fA-F]{1,6}\s?|\\[\s\S]|[A-Za-z0-9_-]|[^\x00-\x7F])+`;
const NAME_AT = new RegExp(NAME, 'y');
const ATTRIBUTE_VALUE = /\s*[~|^$*]?=\s*("[^"]*"|'[^']*'|[^\]\s]*)/y;
/** Names that HTML, JSON or a bundler may write differently (escapes), so a text search for them could miss. */
const UNSEARCHABLE = /[&<>"'\\\s]|[^\x20-\x7E]/;

/** Names an element must carry to match `selector`, or undefined when it can match without any. */
function requiredNames(selector: string): string[] | undefined {
  const plain = dropFunctions(selector);
  const names = new Set<string>();
  const nameAt = (at: number): string | undefined => {
    NAME_AT.lastIndex = at;
    return NAME_AT.exec(plain)?.[0];
  };
  for (let i = 0; i < plain.length; i++) {
    const ch = plain[i]!;
    if (ch === '\\') {
      i++;
    } else if (ch === '.' || ch === '#') {
      const name = nameAt(i + 1);
      if (!name) continue;
      names.add(unescapeName(name));
      i += name.length;
    } else if (ch === '[') {
      let at = i + 1;
      while (plain[at] === ' ') at++;
      const name = nameAt(at);
      if (name) {
        names.add(unescapeName(name));
        ATTRIBUTE_VALUE.lastIndex = at + name.length;
        const value = ATTRIBUTE_VALUE.exec(plain)?.[1]?.replace(/^["']|["']$/g, '');
        if (value && !UNSEARCHABLE.test(value)) names.add(value);
      }
      // Skip to the closing bracket.
      for (; i < plain.length && plain[i] !== ']'; i++) {
        if (plain[i] === '\\') i++;
        else if (plain[i] === '"' || plain[i] === "'") i = closeQuote(plain, i);
      }
    }
  }
  if (names.size === 0) return undefined;
  const list = [...names];
  return list.some((n) => UNSEARCHABLE.test(n)) ? undefined : list;
}

/** One entry per way the rule can match; undefined when some way needs no class or attribute. */
function requirements(rule: Rule): string[][] | undefined {
  const out: string[][] = [];
  const outer = rule.chain.slice(0, -1);
  for (const selector of rule.chain[rule.chain.length - 1] ?? []) {
    const own = requiredNames(selector);
    if (own) {
      out.push(own);
      continue;
    }
    // A nested selector without names of its own (`&:hover`, `> *`) matches under its parent rule.
    let inherited: string[][] | undefined;
    for (let depth = outer.length - 1; depth >= 0 && !inherited; depth--) {
      const level = outer[depth]!.map(requiredNames);
      if (level.every((names): names is string[] => names !== undefined)) inherited = level;
      else if (level.some((names) => names !== undefined)) return undefined;
    }
    if (!inherited) return undefined;
    out.push(...inherited);
  }
  return out.length ? out : undefined;
}

function declarationName(declaration: string): string {
  const colon = declaration.indexOf(':');
  return (colon < 0 ? declaration : declaration.slice(0, colon)).trim();
}

function group(rules: Rule[]): Map<string, Rule[]> {
  const out = new Map<string, Rule[]>();
  for (const r of rules) out.set(r.key, [...(out.get(r.key) ?? []), r]);
  return out;
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Compares two versions of a stylesheet and says what a page must contain to be
 * affected by the difference.
 */
export function cssImpact(before: string, after: string): CssImpact {
  const rulesA = rulesOf(before);
  const rulesB = rulesOf(after);
  const a = group(rulesA);
  const b = group(rulesB);
  const result: CssImpact = { global: false, requires: [], rules: [] };
  const everything = (label: string): CssImpact => ({ global: true, requires: [], rules: [label] });

  // Rules that exist in both versions must keep their relative order, or the cascade may differ.
  const common = (list: Rule[], other: Map<string, Rule[]>) => list.filter((r) => other.has(r.key)).map((r) => r.key);
  const orderA = common(rulesA, b);
  const orderB = common(rulesB, a);
  if (!sameList([...new Set(orderA)], [...new Set(orderB)])) return everything('rule order');

  const changedNames = new Set<string>();
  const touched: Rule[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const ra = a.get(key) ?? [];
    const rb = b.get(key) ?? [];
    const da = ra.flatMap((r) => r.declarations);
    const db = rb.flatMap((r) => r.declarations);
    if (sameList(da, db)) continue;
    const rule = (rb[0] ?? ra[0])!;
    if (rule.opaque) return everything(rule.label);
    if (rule.defines) {
      changedNames.add(rule.defines.name);
      result.rules.push(rule.label);
      continue;
    }
    // Custom properties that were added, removed or given another value matter only where they are read.
    const onlyA = da.filter((d) => !db.includes(d));
    const onlyB = db.filter((d) => !da.includes(d));
    const differing = [...onlyA, ...onlyB];
    if (differing.length && differing.every((d) => declarationName(d).startsWith('--'))) {
      for (const d of differing) changedNames.add(declarationName(d));
      result.rules.push(`${rule.label} { ${[...new Set(differing.map(declarationName))].slice(0, 3).join(', ')} }`);
      continue;
    }
    touched.push(rule);
  }

  // Follow changed names (custom properties, keyframes) to the rules that read them.
  const mentions = (declaration: string, name: string) => {
    const at = declaration.indexOf(name);
    if (at < 0) return false;
    const next = declaration[at + name.length];
    return next === undefined || !/[A-Za-z0-9_-]/.test(next);
  };
  const followed = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const rule of [...rulesA, ...rulesB]) {
      if (rule.opaque || rule.defines) continue;
      for (const d of rule.declarations) {
        const colon = d.indexOf(':');
        const value = colon < 0 ? '' : d.slice(colon + 1);
        const hit = [...changedNames].some((n) => mentions(value, n));
        if (!hit) continue;
        const name = declarationName(d);
        if (name.startsWith('--')) {
          if (!changedNames.has(name)) {
            changedNames.add(name);
            grew = true;
          }
        } else if (!followed.has(rule.key)) {
          followed.add(rule.key);
          touched.push(rule);
        }
      }
    }
  }

  for (const rule of touched) {
    const needs = requirements(rule);
    if (!needs) return everything(rule.label);
    result.requires.push(...needs);
    if (!result.rules.includes(rule.label)) result.rules.push(rule.label);
  }
  // A page that reads a changed name outside this stylesheet (inline style, script, another stylesheet).
  for (const name of changedNames) if (!UNSEARCHABLE.test(name)) result.requires.push([name]);
  return result;
}

const NAME_CHAR = /[A-Za-z0-9_-]/;

/**
 * True when `text` contains `name` as a whole name, not as part of a longer one
 * (`p-4` is not in `sm:top-4`, but is in `"flex p-4"` and in `sm:p-4`). A letter
 * right after a backslash (`\n` inside a string) counts as a boundary.
 */
export function mentionsName(text: string, name: string): boolean {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
    const before = text[at - 1];
    const after = text[at + name.length];
    const escaped = before !== undefined && /[ntr]/.test(before) && text[at - 2] === '\\';
    if ((before === undefined || escaped || !NAME_CHAR.test(before)) && (after === undefined || !NAME_CHAR.test(after)))
      return true;
  }
  return false;
}
