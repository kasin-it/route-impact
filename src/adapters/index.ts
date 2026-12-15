import fs from 'node:fs';
import path from 'node:path';
import type { BuildModel } from '../types.ts';
import { angularAdapter } from './angular.ts';
import { attachReferenced } from './common.ts';
import { nextAdapter } from './next.ts';
import { nuxtAdapter } from './nuxt.ts';
import { reactRouterAdapter } from './react-router.ts';
import { astroAdapter, staticHtmlAdapter } from './static-html.ts';
import { sveltekitAdapter } from './sveltekit.ts';

export interface Adapter {
  /** Framework name used on the command line (`--framework next`). */
  name: string;
  /** True when `dir` (a build output dir or a project root) holds this framework's build. */
  detect(dir: string): boolean;
  load(dir: string): BuildModel;
}

/** Most specific first: generic static HTML must come last. */
export const adapters: Adapter[] = [
  nextAdapter,
  sveltekitAdapter,
  nuxtAdapter,
  reactRouterAdapter,
  angularAdapter,
  astroAdapter,
  staticHtmlAdapter,
];

export function findAdapter(name: string): Adapter {
  const adapter = adapters.find((a) => a.name === name);
  if (!adapter) throw new Error(`unknown framework "${name}"; supported: ${adapters.map((a) => a.name).join(', ')}`);
  return adapter;
}

export function detectAdapter(dir: string): Adapter | undefined {
  return adapters.find((a) => {
    try {
      return a.detect(dir);
    } catch {
      return false;
    }
  });
}

/** Loads a build directory with the named adapter, or the first one that recognizes it. */
export function loadBuild(dir: string, framework?: string): BuildModel {
  const abs = path.resolve(dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`not a directory: ${dir}`);
  const adapter = framework ? findAdapter(framework) : detectAdapter(abs);
  if (!adapter) {
    throw new Error(
      `could not recognize the build in ${dir}; pass --framework (${adapters.map((a) => a.name).join(', ')})`,
    );
  }
  if (framework && !adapter.detect(abs)) throw new Error(`${dir} does not look like a ${framework} build`);
  const model = adapter.load(abs);
  attachReferenced(model);
  return model;
}
