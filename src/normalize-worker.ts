import { parentPort, workerData } from 'node:worker_threads';
import { normalizeBuild, normalizeCheckpoint } from './normalize.ts';
import type { BuildModel } from './types.ts';

const { model, checkpoint } = workerData as { model: BuildModel; checkpoint?: string };
const { files, routeHashes } = checkpoint ? normalizeCheckpoint(model, checkpoint) : normalizeBuild(model);
parentPort!.postMessage({ files, routeHashes });
