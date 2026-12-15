import fs from 'node:fs';
import path from 'node:path';

/** Lists every file under `root`, as POSIX paths relative to it, sorted. */
export function listFiles(root: string): string[] {
  const out: string[] = [];
  // A plain HTML project may serve its own root. Never re-index its saved
  // checkpoints, dependency examples or Git metadata as part of the site.
  const projectRoot = fs.existsSync(path.join(root, '.route-impact', 'config.json'));
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (projectRoot && dir === root && ['.route-impact', 'node_modules', '.git'].includes(entry.name)) continue;
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile()) out.push(toPosix(path.relative(root, abs)));
    }
  };
  walk(root);
  return out.sort();
}

export function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

export function exists(p: string): boolean {
  return fs.existsSync(p);
}

export function readText(p: string): string {
  return fs.readFileSync(p, 'utf8');
}

export function readJson<T = unknown>(p: string): T {
  return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
}

export function tryReadJson<T = unknown>(p: string): T | undefined {
  try {
    return readJson<T>(p);
  } catch {
    return undefined;
  }
}

/** Joins and normalizes a POSIX path relative to the build root; returns undefined if it escapes the root. */
export function joinRel(fromDir: string, spec: string): string | undefined {
  const joined = path.posix.normalize(path.posix.join(fromDir, spec));
  if (joined.startsWith('../') || joined === '..') return undefined;
  return joined.replace(/^\.\//, '');
}

const TEXT_EXT = /\.(m?js|cjs|css|html?|json|rsc|txt|xml|svg|map|meta|body|webmanifest|md)$/i;

/** True for files we normalize as text. Binary files are hashed byte for byte. */
export function isTextFile(rel: string, buf: Buffer): boolean {
  if (TEXT_EXT.test(rel)) return true;
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return false;
  return true;
}
