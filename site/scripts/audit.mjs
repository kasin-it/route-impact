#!/usr/bin/env node
// Builds the site, serves it locally and checks that agents can read it:
//
//   1. Vercel's Agent Readability audit, on the site root and on /docs.
//   2. Our own check of every page, because the audit only samples a few.
//
//   npm run audit                 # fails below a score of 100
//   MIN_SCORE=90 npm run audit
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const port = Number(process.env.PORT ?? 4399);
const origin = `http://localhost:${port}`;
const minScore = process.env.MIN_SCORE ?? '100';
const bin = (name) => path.join(root, 'node_modules', '.bin', name);

const run = (command, args, env = {}) =>
  spawnSync(command, args, { cwd: root, stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;

// Links in llms.txt and the sitemaps are absolute, so build for the address we serve on.
if (run(bin('astro'), ['build'], { SITE_URL: origin }) !== 0) process.exit(1);

const server = spawn(process.execPath, [path.join(root, 'scripts', 'serve.mjs')], {
  cwd: root,
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
});
let failed = false;
try {
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {}
    if (i > 50) throw new Error('the local server did not start');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  for (const target of [origin, `${origin}/docs`]) {
    if (run(bin('agent-readability'), ['audit', target, '--min-score', minScore]) !== 0) failed = true;
  }

  await checkDemo();
  const problems = await checkEveryPage();
  for (const problem of problems) console.log(`  ✗ ${problem}`);
  console.log(
    problems.length
      ? `\n  ${problems.length} problem(s) in the per-page check`
      : '  ✓ every page: Markdown version, negotiation, agent detection, frontmatter, links',
  );
  if (problems.length) failed = true;
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);

async function checkDemo() {
  const html = await (await fetch(origin)).text();
  assert.match(html, /<video\b[^>]*\bcontrols\b/, 'the demo needs playback controls');
  const file = await readFile(path.join(root, 'dist/assets/demo.mp4'));
  const range = (bytes) => fetch(origin + '/assets/demo.mp4', { headers: { Range: 'bytes=' + bytes } });
  for (const [bytes, start, end] of [
    ['128-255', 128, 255],
    ['-32', file.length - 32, file.length - 1],
    [`${file.length - 64}-`, file.length - 64, file.length - 1],
  ]) {
    const res = await range(bytes);
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-range'), `bytes ${start}-${end}/${file.length}`);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), file.subarray(start, end + 1));
  }
  assert.equal((await range(`${file.length}-`)).status, 416);
  console.log('  ✓ video controls and MP4 byte ranges');
}

/** Every page in the sitemaps must be readable as Markdown in all three ways, with working links. */
async function checkEveryPage() {
  const problems = [];
  const text = async (url, headers = {}) => {
    const res = await fetch(url, { headers });
    return { res, body: await res.text() };
  };
  const locs = async (url) => [...(await text(url)).body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const pages = [...(await locs(`${origin}/sitemap-pages.xml`)), ...(await locs(`${origin}/docs/sitemap.xml`))];
  if (pages.length < 2) problems.push('the sitemaps list fewer than two pages');

  for (const page of pages) {
    const pathname = new URL(page).pathname;
    const mdPath = pathname === '/' ? '/index.md' : `${pathname.replace(/\/$/, '')}.md`;
    const html = await text(page, { accept: 'text/html' });
    const direct = await text(origin + mdPath);
    const negotiated = await text(page, { accept: 'text/markdown' });
    const agent = await text(page, { 'user-agent': 'GPTBot/1.0' });

    if (!direct.res.ok) problems.push(`${mdPath}: status ${direct.res.status}`);
    if (negotiated.body !== direct.body) problems.push(`${pathname}: Accept: text/markdown does not return ${mdPath}`);
    if (agent.body !== direct.body) problems.push(`${pathname}: an AI agent user-agent does not get Markdown`);
    if (!negotiated.res.headers.get('vary')?.toLowerCase().includes('accept'))
      problems.push(`${pathname}: Markdown response lacks Vary: Accept`);
    if (!negotiated.res.headers.get('link')?.includes('rel="canonical"'))
      problems.push(`${pathname}: Markdown response lacks a canonical Link header`);
    const front = direct.body.slice(0, direct.body.indexOf('---', 3));
    for (const key of ['title:', 'description:', 'canonical_url:', 'last_updated:'])
      if (!front.includes(key)) problems.push(`${mdPath}: frontmatter lacks ${key}`);
    if ((direct.body.match(/^(`{3,}|~{3,})/gm) ?? []).length % 2)
      problems.push(`${mdPath}: a code fence is not closed`);
    if (direct.body.length > 100_000) problems.push(`${mdPath}: over 100,000 characters`);
    for (const needle of ['rel="canonical"', `href="${mdPath}"`, 'application/ld+json'])
      if (!html.body.includes(needle)) problems.push(`${pathname}: HTML lacks ${needle}`);
    if ((/<meta name="description" content="([^"]*)"/.exec(html.body)?.[1] ?? '').length < 50)
      problems.push(`${pathname}: meta description shorter than 50 characters`);
    for (const m of direct.body.matchAll(/\]\((\/[^)#\s]*)/g)) {
      const res = await fetch(origin + m[1], { headers: { accept: 'text/html' } });
      if (!res.ok) problems.push(`${mdPath}: broken link ${m[1]} (${res.status})`);
    }
  }

  for (const file of ['/llms.txt', '/llms-full.txt', '/sitemap.md']) {
    const { res, body } = await text(origin + file);
    if (!res.ok) problems.push(`${file}: status ${res.status}`);
    for (const m of body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
      if (!m[1].startsWith(origin)) continue;
      const linked = await fetch(m[1]);
      if (!linked.ok) problems.push(`${file}: broken link ${m[1]} (${linked.status})`);
    }
  }

  const missing = await text(`${origin}/no-such-page`, { accept: 'text/markdown' });
  if (missing.res.status !== 404 || !missing.body.includes('/llms.txt'))
    problems.push('a missing page does not return a Markdown 404 that points to /llms.txt');
  const missingForPeople = await text(`${origin}/no-such-page`, { accept: 'text/html' });
  if (missingForPeople.res.status !== 404) problems.push('a missing page does not return 404 to browsers');
  return problems;
}
