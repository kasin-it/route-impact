import * as acorn from 'acorn';

export type AnyNode = acorn.AnyNode;

/** Parses JS (ESM first, then script). Returns undefined when it isn't parseable JS. */
export function parseJs(src: string): acorn.Program | undefined {
  for (const sourceType of ['module', 'script'] as const) {
    try {
      return acorn.parse(src, { ecmaVersion: 'latest', sourceType, allowHashBang: true });
    } catch {
      // try the next mode
    }
  }
  return undefined;
}

/** Marker for values that aren't plain literals (functions, identifiers, calls...). */
export const NOT_LITERAL: unique symbol = Symbol('not-literal');

/**
 * Turns a literal-ish AST node into a plain value: objects, arrays, strings,
 * numbers, booleans, null, regexes (as their source) and template strings
 * without expressions. Anything else becomes `NOT_LITERAL`. Never runs code.
 */
export function literalValue(node: AnyNode | null | undefined, env?: Map<string, unknown>): unknown {
  if (!node) return NOT_LITERAL;
  const lv = (n: AnyNode | null | undefined) => literalValue(n, env);
  switch (node.type) {
    case 'Literal':
      if ('regex' in node && node.regex) return node.regex.pattern;
      return node.value;
    case 'TemplateLiteral':
      return node.expressions.length === 0 ? node.quasis.map((q) => q.value.cooked).join('') : NOT_LITERAL;
    case 'UnaryExpression':
      if (node.operator === '-' && node.argument.type === 'Literal' && typeof node.argument.value === 'number') {
        return -node.argument.value;
      }
      if (node.operator === '!' && node.argument.type === 'Literal') return !node.argument.value;
      if (node.operator === 'void') return undefined;
      return NOT_LITERAL;
    case 'Identifier':
      if (env?.has(node.name)) return env.get(node.name);
      return node.name === 'undefined' ? undefined : NOT_LITERAL;
    case 'BinaryExpression': {
      if (node.operator !== '+') return NOT_LITERAL;
      const l = lv(node.left as AnyNode);
      const r = lv(node.right);
      if ((typeof l === 'string' || typeof l === 'number') && (typeof r === 'string' || typeof r === 'number')) {
        return (l as string) + (r as string);
      }
      return NOT_LITERAL;
    }
    case 'MemberExpression': {
      if (node.object.type === 'Super') return NOT_LITERAL;
      const obj = lv(node.object as AnyNode);
      const key = node.computed
        ? lv(node.property as AnyNode)
        : node.property.type === 'Identifier'
          ? node.property.name
          : NOT_LITERAL;
      if (obj && typeof obj === 'object' && (typeof key === 'string' || typeof key === 'number')) {
        return (obj as Record<string, unknown>)[key as string] ?? NOT_LITERAL;
      }
      return NOT_LITERAL;
    }
    case 'ArrayExpression':
      return node.elements.map((el) => (el && el.type !== 'SpreadElement' ? lv(el) : NOT_LITERAL));
    case 'ObjectExpression': {
      const out: Record<string, unknown> = {};
      for (const prop of node.properties) {
        if (prop.type !== 'Property' || prop.computed) continue;
        const key = propKey(prop.key);
        if (key === undefined) continue;
        out[key] = lv(prop.value as AnyNode);
      }
      return out;
    }
    case 'AssignmentExpression':
      // Minifiers write `a = {...}` inline to reuse a value: `file: j = {...}`.
      return lv(node.right);
    case 'SequenceExpression':
      return lv(node.expressions[node.expressions.length - 1]);
    case 'LogicalExpression': {
      const l = lv(node.left);
      return l === NOT_LITERAL || l === undefined || l === null ? lv(node.right) : l;
    }
    default:
      return NOT_LITERAL;
  }
}

export function propKey(key: AnyNode): string | undefined {
  if (key.type === 'Identifier') return key.name;
  if (key.type === 'Literal' && (typeof key.value === 'string' || typeof key.value === 'number'))
    return String(key.value);
  return undefined;
}

/** Calls `visit` for every node in the tree (pre-order). */
export function walk(node: AnyNode, visit: (node: AnyNode, parent: AnyNode | undefined) => void): void {
  const stack: Array<[AnyNode, AnyNode | undefined]> = [[node, undefined]];
  while (stack.length) {
    const [cur, parent] = stack.pop()!;
    visit(cur, parent);
    for (const key of Object.keys(cur)) {
      if (key === 'type' || key === 'start' || key === 'end' || key === 'loc' || key === 'range') continue;
      const value = (cur as unknown as Record<string, unknown>)[key];
      if (Array.isArray(value)) {
        for (let i = value.length - 1; i >= 0; i--) {
          const child = value[i];
          if (child && typeof child === 'object' && typeof (child as AnyNode).type === 'string')
            stack.push([child as AnyNode, cur]);
        }
      } else if (value && typeof value === 'object' && typeof (value as AnyNode).type === 'string') {
        stack.push([value as AnyNode, cur]);
      }
    }
  }
}

/** Values of `export const <name> = <literal>` in an ES module. */
export function exportedConsts(program: acorn.Program): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const stmt of program.body) {
    if (stmt.type !== 'ExportNamedDeclaration' || !stmt.declaration) continue;
    if (stmt.declaration.type !== 'VariableDeclaration') continue;
    for (const decl of stmt.declaration.declarations) {
      if (decl.id.type === 'Identifier') out[decl.id.name] = literalValue(decl.init as AnyNode | null);
    }
  }
  return out;
}

/**
 * Finds `<target> = <object literal>` assignments anywhere in the file, where
 * target is a member expression ending in `name` (e.g. `globalThis.__RSC_MANIFEST["/x"]`,
 * `window.__reactRouterManifest`). Returns the computed key (if any) and value.
 */
export function memberAssignments(program: acorn.Program, name: string): Array<{ key?: string; value: unknown }> {
  const out: Array<{ key?: string; value: unknown }> = [];
  walk(program, (node) => {
    if (node.type !== 'AssignmentExpression' || node.left.type !== 'MemberExpression') return;
    const left = node.left;
    if (left.computed && left.object.type === 'MemberExpression' && memberName(left.object) === name) {
      const key = literalValue(left.property as AnyNode);
      out.push({ key: typeof key === 'string' ? key : undefined, value: literalValue(node.right) });
    } else if (memberName(left) === name) {
      out.push({ value: literalValue(node.right) });
    }
  });
  return out;
}

function memberName(node: acorn.MemberExpression): string | undefined {
  if (node.computed) {
    const v = literalValue(node.property as AnyNode);
    return typeof v === 'string' ? v : undefined;
  }
  return node.property.type === 'Identifier' ? node.property.name : undefined;
}

/**
 * Static import specifiers of an ES module or a script: `import x from "y"`,
 * `import "y"`, `export * from "y"`. Dynamic `import()` is listed separately,
 * because lazy imports often point at other routes.
 */
export function importSpecifiers(src: string): { static: string[]; dynamic: string[] } {
  const program = parseJs(src);
  const out = { static: [] as string[], dynamic: [] as string[] };
  if (!program) {
    // Fall back to a regex for files acorn can't parse.
    for (const m of src.matchAll(/\bimport\s*(?:[\w*{}\s,$]+from\s*)?["']([^"']+)["']/g)) out.static.push(m[1]!);
    for (const m of src.matchAll(/\bexport\s*(?:\*|\{[^}]*\})\s*from\s*["']([^"']+)["']/g)) out.static.push(m[1]!);
    for (const m of src.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) out.dynamic.push(m[1]!);
    return out;
  }
  for (const stmt of program.body) {
    if (
      (stmt.type === 'ImportDeclaration' ||
        stmt.type === 'ExportAllDeclaration' ||
        stmt.type === 'ExportNamedDeclaration') &&
      stmt.source
    ) {
      const v = stmt.source.value;
      if (typeof v === 'string') out.static.push(v);
    }
  }
  walk(program, (node) => {
    if (node.type === 'ImportExpression') {
      const v = literalValue(node.source);
      if (typeof v === 'string') out.dynamic.push(v);
    }
  });
  return out;
}

/**
 * Evaluates every `const`/`let`/`var` declarator whose initializer is
 * literal-ish (strings, arrays, objects, `+` concatenation, references to
 * earlier constants), in source order, into one flat environment. Enough for
 * compact generated manifests like `const p0 = "static/"; const s = [p0 + "a.js"]`.
 * Never runs code.
 */
export function collectConsts(program: acorn.Program): Map<string, unknown> {
  const env = new Map<string, unknown>();
  walk(program, (node) => {
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) {
      const v = literalValue(node.init, env);
      if (v !== NOT_LITERAL) env.set(node.id.name, v);
    }
  });
  return env;
}

/**
 * All `<anything>["key"] = value` assignments, evaluated with `env`. Used for
 * `globalThis.__RSC_MANIFEST["/checkout/page"] = {...}` and similar.
 */
export function keyedAssignments(
  program: acorn.Program,
  env: Map<string, unknown>,
): Array<{ key: string; value: unknown }> {
  const out: Array<{ key: string; value: unknown }> = [];
  walk(program, (node) => {
    if (node.type !== 'AssignmentExpression' || node.left.type !== 'MemberExpression' || !node.left.computed) return;
    const key = literalValue(node.left.property as AnyNode, env);
    if (typeof key !== 'string') return;
    out.push({ key, value: literalValue(node.right, env) });
  });
  return out;
}
