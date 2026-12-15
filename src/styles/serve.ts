// Makes a built app reachable over HTTP for the style capture: either a small
// static file server (static sites), or the app's own start command.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';

export interface Served {
  url: string;
  stop(): Promise<void>;
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.webmanifest': 'application/manifest+json',
};

/** Serves a folder the way static hosts do: `/about` finds `about.html` or `about/index.html`. */
export function serveStatic(dir: string, options: { spa?: boolean } = {}): Promise<Served> {
  const root = path.resolve(dir);
  const resolveFile = (pathname: string): string | undefined => {
    let rel: string;
    try {
      rel = decodeURIComponent(pathname);
    } catch {
      return undefined;
    }
    const base = path.join(root, path.normalize(rel));
    if (base !== root && !base.startsWith(root + path.sep)) return undefined;
    for (const candidate of [base, `${base}.html`, path.join(base, 'index.html')]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    return undefined;
  };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    let file = resolveFile(pathname);
    let status = 200;
    if (!file) {
      // Single-page apps answer every address with their shell; other sites with their 404 page.
      const fallback = path.join(root, options.spa && !path.extname(pathname) ? 'index.html' : '404.html');
      if (fs.existsSync(fallback)) file = fallback;
      status = options.spa && !path.extname(pathname) ? 200 : 404;
    }
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    res.writeHead(status, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo;
      resolve({
        url: `http://127.0.0.1:${port}`,
        stop: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

async function answers(url: string): Promise<boolean> {
  try {
    await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Starts the app with `command` (run through the shell in `cwd`) and waits until `url` answers.
 * `{port}` in the command and the `PORT` variable carry the port of `url`.
 */
export async function serveCommand(cwd: string, command: string, url: string, timeoutMs = 90_000): Promise<Served> {
  if (await answers(url))
    throw new Error(
      `something already answers at ${url}; stop it first, so the styles are read from this build and not from another server`,
    );
  const port = new URL(url).port || '80';
  const line = command.replaceAll('{port}', port);
  process.stderr.write(`route-impact: starting the app (${line})\n`);
  const child = spawn(line, {
    cwd,
    shell: true,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: port, NITRO_PORT: port, HOST: process.env['HOST'] ?? 'localhost' },
  });
  let log = '';
  const keep = (chunk: Buffer) => {
    log = (log + chunk.toString()).slice(-4000);
  };
  child.stdout!.on('data', keep);
  child.stderr!.on('data', keep);
  let exited: number | null | undefined;
  child.on('exit', (code) => {
    exited = code;
  });
  const stop = async () => {
    if (exited !== undefined || child.pid === undefined) return;
    if (process.platform === 'win32')
      spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        // already gone
      }
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        try {
          if (child.pid !== undefined && process.platform !== 'win32') process.kill(-child.pid, 'SIGKILL');
        } catch {
          // already gone
        }
        resolve();
      }, 5000);
      child.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  };
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (exited !== undefined)
      throw new Error(
        `the start command ended before the app answered at ${url} (${line}):\n${log.trim().split('\n').slice(-8).join('\n')}`,
      );
    if (await answers(url)) return { url: url.replace(/\/+$/, ''), stop };
    await new Promise((r) => setTimeout(r, 300));
  }
  await stop();
  throw new Error(
    `the app did not answer at ${url} within ${timeoutMs / 1000} seconds (${line}); set the right address with --url`,
  );
}
