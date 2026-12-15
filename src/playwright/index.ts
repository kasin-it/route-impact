import { test as base, type Page, type Frame } from '@playwright/test';

export { expect } from '@playwright/test';
export {
  buildPlaywrightMap,
  selectPlaywrightTests,
  type PlaywrightCase,
  type PlaywrightMap,
  type PlaywrightSuite,
} from './selection.ts';

/** Use this as the base for test.extend(). Ordinary runs use Playwright's own fixtures. */
export const test: typeof base =
  process.env.ROUTE_IMPACT_PW_INDEX !== '1'
    ? base
    : base.extend({
        // Override context instead of requesting a browser for API-only tests.
        context: async ({ context, baseURL }, use, info) => {
          const paths = new Set<string>();
          const listeners = new Map<Page, (frame: Frame) => void>();
          let origin = baseURL ? new URL(baseURL).origin : undefined;
          let complete = true;
          function watch(page: Page) {
            if (listeners.has(page)) return;
            const record = (frame: Frame) => {
              if (frame !== page.mainFrame() || frame.url() === 'about:blank') return;
              try {
                const url = new URL(frame.url());
                origin ??= url.origin;
                if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) complete = false;
                else paths.add(url.pathname);
              } catch {
                complete = false;
              }
            };
            listeners.set(page, record);
            page.on('framenavigated', record);
            record(page.mainFrame());
          }
          context.on('page', watch);
          for (const page of context.pages()) watch(page);
          try {
            await use(context);
          } finally {
            context.off('page', watch);
            for (const [page, listener] of listeners) page.off('framenavigated', listener);
            await info.attach('route-impact:paths', {
              body: JSON.stringify({ paths: [...paths], complete }),
              contentType: 'application/json',
            });
          }
        },
      });
