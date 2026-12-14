#!/usr/bin/env node
// A minimal "bundler": copies site/ to dist/ and gives each asset a content
// hash in its name (price.js → price-1a2b3c4d.js), the way real bundlers do.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const src = path.join(here, 'site');
const out = path.join(here, 'dist');
fs.rmSync(out, { recursive: true, force: true });

const files = fs.readdirSync(src, { recursive: true }).filter((f) => fs.statSync(path.join(src, f)).isFile());
const renamed = new Map();
for (const f of files.filter((f) => !f.endsWith('.html'))) {
  const body = fs.readFileSync(path.join(src, f));
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 8);
  const ext = path.extname(f);
  const hashed = `${f.slice(0, -ext.length)}-${hash}${ext}`;
  renamed.set('/' + f.split(path.sep).join('/'), '/' + hashed.split(path.sep).join('/'));
  fs.mkdirSync(path.dirname(path.join(out, hashed)), { recursive: true });
  fs.writeFileSync(path.join(out, hashed), body);
}
for (const f of files.filter((f) => f.endsWith('.html'))) {
  let html = fs.readFileSync(path.join(src, f), 'utf8');
  for (const [from, to] of renamed) html = html.replaceAll(`"${from}"`, `"${to}"`);
  fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true });
  fs.writeFileSync(path.join(out, f), html);
}
console.log(`Built ${files.length} files into dist/`);
