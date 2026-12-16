#!/usr/bin/env node
// Serves dist/ the way the deployed site behaves: static files, with the
// middleware in front that gives AI agents Markdown. Use it to check the real
// build locally, to run the agent readability audit, or to host on any Node server.
//
//   npm run build && npm start            # http://localhost:4321
//   PORT=8080 npm start
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import middleware, { config } from '../middleware.ts';

const dist = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'dist');
const port = Number(process.env.PORT ?? 4321);
const matcher = new RegExp(`^${config.matcher}$`);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};

/** The file in dist/ for a request path, or undefined. */
function resolve(pathname) {
  const safe = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  const base = path.join(dist, safe);
  if (!base.startsWith(dist)) return undefined;
  for (const candidate of [base, path.join(base, 'index.html'), `${base.replace(/[/\\]$/, '')}.html`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return undefined;
}

function sendFile(res, file, status, extraHeaders, head, range) {
  const { size } = fs.statSync(file);
  const headers = {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Length': size,
    ...extraHeaders,
  };
  if (headers['Content-Type'] === 'video/mp4') {
    headers['Accept-Ranges'] = 'bytes';
    // Browsers seek using one inclusive byte range. Ignore unsupported multi-range requests.
    const match = !head && /^bytes=(\d*)-(\d*)$/.exec(range ?? '');
    if (match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
        return;
      }
      res.writeHead(206, {
        ...headers,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': end - start + 1,
      });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
  }
  res.writeHead(status, headers);
  if (head) res.end();
  else fs.createReadStream(file).pipe(res);
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? `localhost:${port}`}`);
      const head = req.method === 'HEAD';
      let extra = {};
      if (matcher.test(url.pathname)) {
        const headers = new Headers();
        for (const [key, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(key, value);
        const answer = await middleware(new Request(url, { method: req.method, headers }));
        if (!answer.headers.has('x-middleware-next')) {
          // The middleware answered itself: Markdown for an agent, or a Markdown 404.
          res.writeHead(answer.status, Object.fromEntries(answer.headers));
          if (head || !answer.body) res.end();
          else Readable.fromWeb(answer.body).pipe(res);
          return;
        }
        // It let the request through: keep the headers it added.
        extra = Object.fromEntries([...answer.headers].filter(([key]) => !key.startsWith('x-middleware-')));
      }
      const file = resolve(url.pathname);
      if (file) return sendFile(res, file, 200, extra, head, req.headers.range);
      const missing = path.join(dist, '404.html');
      if (fs.existsSync(missing)) return sendFile(res, missing, 404, extra, head);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found\n');
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Server error\n');
      console.error(error);
    }
  })
  .listen(port, () => console.log(`route-impact site on http://localhost:${port}`));
