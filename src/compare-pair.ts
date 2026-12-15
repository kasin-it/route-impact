import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { diffNormalizedBuilds, type DiffOptions } from './diff.ts';
import { normalizeBuild, normalizeCheckpoint, restoreBuild, type NormalizedBuild } from './normalize.ts';
import type { BuildModel, DiffResult } from './types.ts';

// Starting a worker costs more than hashing a small build. Count distinct
// paths so a shared layout used on hundreds of routes only counts once.
function largeBuild(model: BuildModel): boolean {
  const files = new Set<string>();
  for (const route of model.routes) {
    for (const asset of route.assets) {
      files.add(asset.file);
      if (files.size >= 512) return true;
    }
  }
  return false;
}

function normalize(model: BuildModel, checkpoint?: string): NormalizedBuild {
  return checkpoint ? normalizeCheckpoint(model, checkpoint) : normalizeBuild(model);
}

/** Normalize the two independent builds concurrently on multi-core machines. */
export async function comparePair(
  base: BuildModel,
  head: BuildModel,
  options: DiffOptions,
  checkpoints: { base?: string; head?: string } = {},
): Promise<DiffResult> {
  if (availableParallelism() < 2 || !largeBuild(base) || !largeBuild(head)) {
    return diffNormalizedBuilds(normalize(base, checkpoints.base), normalize(head, checkpoints.head), options);
  }
  const entry = import.meta.url.endsWith('.ts') ? './normalize-worker.ts' : './normalize-worker.js';
  const worker = new Worker(new URL(entry, import.meta.url), {
    workerData: { model: base, checkpoint: checkpoints.base },
  });
  const result = new Promise<Pick<NormalizedBuild, 'files' | 'routeHashes'>>((resolve, reject) => {
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => reject(new Error(`Build analysis worker exited without a result (code ${code})`)));
  });
  let after: NormalizedBuild;
  try {
    after = normalize(head, checkpoints.head);
  } catch (error) {
    // Finish cleanup before callers remove a temporary checkout.
    result.catch(() => undefined);
    await worker.terminate();
    throw error;
  }
  const before = restoreBuild(base, await result);
  return diffNormalizedBuilds(before, after, options);
}
