import path from 'node:path';

const CAMEL_WORDS = /^[A-Z]?[a-z]+(?:[A-Z][a-z]+)*$/;

/** True when `s` looks like a content hash rather than a word. */
export function isHashy(s: string): boolean {
  if (s.length < 6 || s.length > 40) return false;
  if (!/^[A-Za-z0-9_-]+$/.test(s)) return false;
  const digits = /[0-9]/.test(s);
  if (digits) return /[A-Za-z]/.test(s) || s.length >= 8;
  const lower = /[a-z]/.test(s);
  const upper = /[A-Z]/.test(s);
  if (lower && upper && s.length >= 8 && !CAMEL_WORDS.test(s.replace(/[-_]/g, ''))) return true;
  return /[-_]/.test(s) && s.length === 8 && lower && upper;
}

/** Splits `name.js.map` style compound extensions off a basename. */
function splitExt(base: string): [string, string] {
  const m =
    /^(.*?)((?:\.(?:m?js|cjs|css|html?|json|rsc|map|txt|wasm|woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|_))+)$/i.exec(
      base,
    );
  if (m && m[1]) return [m[1], m[2]!];
  return [base, ''];
}

/**
 * Removes content hashes from a file's basename: `checkout-BX12ab_Q.js` →
 * `checkout-[hash].js`, `5.Dk2l1a9x.js` → `5.[hash].js`, `0b7wd0iv33c18.js` →
 * `[hash].js`. Returns the input unchanged when no hash is found.
 */
export function stripHash(base: string): string {
  const [stem, ext] = splitExt(base);
  const parts = stem.split('.');
  const outParts = parts.map((part) => {
    // Turbopack: 13-char lowercase base32 content hash, may contain - or _.
    // A word plus an 8-char hex hash (`site-ec8ec4a4`, webpack `[name]-[contenthash:8]`)
    // can also be 13 chars long: leave it to the name-hash rules below.
    const wordHex = /^[a-z]{2,}-[0-9a-f]{8}$/.test(part);
    if (!wordHex && /^[0-9a-z_-]{13}$/.test(part) && /\d/.test(part) && /[a-z]/.test(part)) return '[hash]';
    const tp = /^(.+_)([0-9a-z_-]{13})$/.exec(part);
    if (tp && /\d/.test(tp[2]!) && /[a-z]/.test(tp[2]!)) return `${tp[1]}[hash]`;
    // Vite/Rollup `[name]-[hash]` with an 8-char base64url hash (may itself contain - or _).
    let m = /^(.+?)-([A-Za-z0-9_-]{8})$/.exec(part);
    const viteHash = (h: string) => isHashy(h) || (/[a-z]/.test(h) && (h.match(/[A-Z]/g)?.length ?? 0) >= 2);
    if (m && viteHash(m[2]!) && !isHashy(m[1]!)) return `${m[1]}-[hash]`;
    // webpack/esbuild `[name]-[hex or base32 hash]`, `[name]__[hash]`, `[name]~[hash]`.
    m = /^(.*[^A-Za-z0-9])([A-Za-z0-9]{6,})$/.exec(part);
    if (m && isHashy(m[2]!) && !/^[-_~.]*$/.test(m[1]!)) return `${m[1]}[hash]`;
    // The whole part is a hash: `0b7wd0iv33c18`, `DwedN5G-`.
    if (isHashy(part) && (!/[-_]/.test(part) || part.length <= 10)) return '[hash]';
    if (m && isHashy(m[2]!)) return `${m[1]}[hash]`;
    return part;
  });
  return outParts.join('.') + ext;
}

/** `stripHash` applied to the basename of a relative path. */
export function stripHashPath(rel: string): string {
  const dir = path.posix.dirname(rel);
  const base = stripHash(path.posix.basename(rel));
  return dir === '.' ? base : `${dir}/${base}`;
}

export function hasHash(rel: string): boolean {
  const base = path.posix.basename(rel);
  return stripHash(base) !== base;
}

const EXTENSION =
  /\.(?:m?js|cjs|css|json|html?|rsc|map|wasm|woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg|ico|txt)\b/g;
const NAME_CHAR = /[A-Za-z0-9_\-.~@[\]]/;

/**
 * Find bundled filenames in text. Starting at the extension avoids retrying
 * every possible prefix in long strings such as inline base64 data.
 */
export function* fileNameSpans(text: string): Generator<[start: number, end: number]> {
  let start = -1;
  let end = -1;
  for (const match of text.matchAll(EXTENSION)) {
    let left = match.index;
    while (left > 0 && left > end && NAME_CHAR.test(text[left - 1]!)) left--;
    // Keep the longest match in a single name (e.g. app.js.map), without
    // walking over the same prefix again for every extension.
    if (left !== end) {
      if (left === match.index) continue;
      if (start >= 0) yield [start, end];
      start = left;
    }
    end = match.index + match[0].length;
  }
  if (start >= 0) yield [start, end];
}
