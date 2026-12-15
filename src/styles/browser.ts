// A minimal driver for a locally installed Chrome, Chromium or Edge over the
// DevTools protocol. No browser library is needed: Node's own WebSocket talks
// to the browser, and the browser only ever opens pages of the app under test.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function onPath(names: string[]): string[] {
  const dirs = (process.env['PATH'] ?? '').split(path.delimiter).filter(Boolean);
  return names.flatMap((name) => dirs.map((dir) => path.join(dir, name)));
}

/** Newest browser that Playwright or Puppeteer downloaded, if any. */
function downloaded(cache: string, pattern: RegExp, inner: string[]): string[] {
  let entries: string[];
  try {
    entries = fs
      .readdirSync(cache)
      .filter((e) => pattern.test(e))
      .sort()
      .reverse();
  } catch {
    return [];
  }
  return entries.flatMap((e) => inner.map((rel) => path.join(cache, e, rel)));
}

/** Finds a Chromium-based browser: the given path, an env variable, the usual install places. */
export function findBrowser(explicit?: string): string | undefined {
  const home = os.homedir();
  const env = [
    explicit,
    process.env['ROUTE_IMPACT_BROWSER'],
    process.env['CHROME_PATH'],
    process.env['PUPPETEER_EXECUTABLE_PATH'],
  ].filter((p): p is string => !!p);
  let candidates: string[];
  if (process.platform === 'darwin') {
    const apps = ['/Applications', path.join(home, 'Applications')];
    candidates = [
      ...apps.flatMap((a) => [
        `${a}/Google Chrome.app/Contents/MacOS/Google Chrome`,
        `${a}/Chromium.app/Contents/MacOS/Chromium`,
        `${a}/Microsoft Edge.app/Contents/MacOS/Microsoft Edge`,
        `${a}/Brave Browser.app/Contents/MacOS/Brave Browser`,
      ]),
      ...downloaded(path.join(home, 'Library/Caches/ms-playwright'), /^chromium-\d+$/, [
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      ]),
    ];
  } else if (process.platform === 'win32') {
    const roots = [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env['LOCALAPPDATA']].filter(
      (p): p is string => !!p,
    );
    candidates = [
      ...roots.flatMap((r) => [
        `${r}\\Google\\Chrome\\Application\\chrome.exe`,
        `${r}\\Microsoft\\Edge\\Application\\msedge.exe`,
        `${r}\\Chromium\\Application\\chrome.exe`,
      ]),
      ...downloaded(path.join(process.env['LOCALAPPDATA'] ?? home, 'ms-playwright'), /^chromium-\d+$/, [
        'chrome-win\\chrome.exe',
        'chrome-win64\\chrome.exe',
      ]),
    ];
  } else {
    candidates = [
      ...onPath([
        'google-chrome',
        'google-chrome-stable',
        'chromium',
        'chromium-browser',
        'microsoft-edge',
        'brave-browser',
      ]),
      ...downloaded(path.join(home, '.cache/ms-playwright'), /^chromium-\d+$/, [
        'chrome-linux64/chrome',
        'chrome-linux/chrome',
      ]),
    ];
  }
  return [...env, ...candidates].find((p) => fs.existsSync(p));
}

type Listener = (params: Record<string, unknown>) => void;

/** One connection to the browser; commands are addressed to a page through its session id. */
class Connection {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
  private listeners = new Map<string, Set<Listener>>();
  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (event) => this.receive(String(event.data)));
    ws.addEventListener('close', () => {
      for (const p of this.pending.values()) p.reject(new Error('the browser closed'));
      this.pending.clear();
    });
  }

  static open(url: string): Promise<Connection> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener('open', () => resolve(new Connection(ws)));
      ws.addEventListener('error', () => reject(new Error('could not connect to the browser')));
    });
  }

  private receive(data: string): void {
    const msg = JSON.parse(data) as {
      id?: number;
      result?: Record<string, unknown>;
      error?: { message: string };
      method?: string;
      params?: Record<string, unknown>;
      sessionId?: string;
    };
    if (msg.id !== undefined) {
      const p = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(msg.error.message));
      else p?.resolve(msg.result ?? {});
      return;
    }
    for (const fn of this.listeners.get(`${msg.sessionId ?? ''}:${msg.method}`) ?? []) fn(msg.params ?? {});
  }

  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }

  on(sessionId: string, method: string, fn: Listener): () => void {
    const key = `${sessionId}:${method}`;
    const set = this.listeners.get(key) ?? new Set<Listener>();
    set.add(fn);
    this.listeners.set(key, set);
    return () => set.delete(fn);
  }

  close(): void {
    this.ws.close();
  }
}

export interface PageResult<T> {
  /** HTTP status of the page itself. */
  status?: number;
  value: T;
}

export interface Browser {
  /** Name and version, e.g. `Chrome/142.0.0.0`. */
  version: string;
  /** Opens `url`, waits for it to load, runs `expression` in the page and returns what it resolves to. */
  evaluate<T>(
    url: string,
    expression: string,
    options?: { width?: number; height?: number; timeoutMs?: number },
  ): Promise<PageResult<T>>;
  close(): Promise<void>;
}

function start(binary: string, dataDir: string, sandbox: boolean): Promise<{ child: ChildProcess; endpoint: string }> {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${dataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--disable-background-networking',
    '--disable-extensions',
    ...(sandbox ? [] : ['--no-sandbox']),
    'about:blank',
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`the browser did not start within 30 seconds (${binary})`));
    }, 30_000);
    child.stderr!.on('data', (chunk: Buffer) => {
      log += chunk.toString();
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(log);
      if (m) {
        clearTimeout(timer);
        resolve({ child, endpoint: m[1]! });
      }
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`could not start the browser (${binary}): ${e.message}`));
    });
    child.on('exit', () => {
      clearTimeout(timer);
      reject(
        Object.assign(new Error(`the browser exited while starting (${binary}): ${log.trim().split('\n')[0] ?? ''}`), {
          sandbox: /No usable sandbox/.test(log),
        }),
      );
    });
  });
}

/** Starts a headless browser. The caller must `close()` it. */
export async function launchBrowser(explicit?: string): Promise<Browser> {
  const binary = findBrowser(explicit);
  if (!binary) {
    throw new Error(
      'no Chrome, Chromium or Edge was found; install one, or point to it with --browser <path> or the CHROME_PATH environment variable',
    );
  }
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'route-impact-browser-'));
  let started: { child: ChildProcess; endpoint: string };
  try {
    started = await start(binary, dataDir, true);
  } catch (e) {
    // Some Linux setups (containers, CI, AppArmor) forbid the browser's sandbox. Only pages of the app under test are opened.
    if (!(e as { sandbox?: boolean }).sandbox) throw e;
    started = await start(binary, dataDir, false);
  }
  const { child, endpoint } = started;
  const cdp = await Connection.open(endpoint);
  const info = await cdp.send('Browser.getVersion');

  const evaluate = async <T>(
    url: string,
    expression: string,
    options: { width?: number; height?: number; timeoutMs?: number } = {},
  ): Promise<PageResult<T>> => {
    const timeoutMs = options.timeoutMs ?? 45_000;
    const { targetId } = (await cdp.send('Target.createTarget', { url: 'about:blank' })) as { targetId: string };
    try {
      const { sessionId } = (await cdp.send('Target.attachToTarget', { targetId, flatten: true })) as {
        sessionId: string;
      };
      await cdp.send(
        'Emulation.setDeviceMetricsOverride',
        { width: options.width ?? 1280, height: options.height ?? 800, deviceScaleFactor: 1, mobile: false },
        sessionId,
      );
      await cdp.send(
        'Emulation.setEmulatedMedia',
        { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] },
        sessionId,
      );
      await cdp.send('Page.enable', {}, sessionId);
      await cdp.send('Network.enable', {}, sessionId);
      let status: number | undefined;
      const offResponse = cdp.on(sessionId, 'Network.responseReceived', (p) => {
        const response = p['response'] as { status?: number } | undefined;
        if (p['type'] === 'Document' && status === undefined) status = response?.status;
      });
      const loaded = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`${url} did not finish loading within ${timeoutMs / 1000} seconds`)),
          timeoutMs,
        );
        const off = cdp.on(sessionId, 'Page.loadEventFired', () => {
          clearTimeout(timer);
          off();
          resolve();
        });
      });
      loaded.catch(() => undefined);
      const nav = (await cdp.send('Page.navigate', { url }, sessionId)) as { errorText?: string };
      if (nav.errorText) throw new Error(`could not open ${url}: ${nav.errorText}`);
      await loaded;
      offResponse();
      let lastError: Error | undefined;
      // A page that redirects itself right after loading destroys the script's context: try again once it settled.
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = (await cdp.send(
            'Runtime.evaluate',
            { expression, awaitPromise: true, returnByValue: true, timeout: timeoutMs },
            sessionId,
          )) as {
            result?: { value?: T };
            exceptionDetails?: { text?: string; exception?: { description?: string } };
          };
          if (res.exceptionDetails)
            throw new Error(
              res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? 'script failed',
            );
          return { status, value: res.result?.value as T };
        } catch (e) {
          lastError = e as Error;
          if (!/context|navigat/i.test(lastError.message)) break;
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      throw lastError ?? new Error(`could not read ${url}`);
    } finally {
      await cdp.send('Target.closeTarget', { targetId }).catch(() => undefined);
    }
  };

  return {
    version: String(info['product'] ?? 'unknown'),
    evaluate,
    close: async () => {
      await cdp.send('Browser.close').catch(() => undefined);
      cdp.close();
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null) return resolve();
        const timer = setTimeout(() => {
          child.kill('SIGKILL');
          resolve();
        }, 5000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
