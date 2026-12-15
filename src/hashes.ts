import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { BuildModel } from './types.ts';
import { tryReadJson } from './util/fs.ts';

export function digest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

// Bump when normalization or the route hash algorithm changes.
const SCHEMA = 'route-impact/hashes-1';

interface CheckpointHashes {
  files: string[];
  routes: Record<string, string>;
}

/**
 * Checkpoint hashes are an optimization. Verify both the index and its inputs
 * before reusing it, even when a file was replaced with one of the same size.
 * Hashing raw bytes avoids decoding and normalizing an unchanged checkpoint.
 */
export function checkpointChecksum(model: BuildModel, rels: string[]) {
  const hash = createHash('sha256');
  hash.update(
    JSON.stringify([
      SCHEMA,
      model.framework,
      model.routes,
      [...model.logicalIds],
      model.volatileTokens,
      model.volatilePatterns.map(({ pattern, replacement, files }) => [String(pattern), replacement, String(files)]),
      rels,
    ]),
  );
  return {
    add(data: Buffer) {
      hash.update(String(data.length) + ':').update(data);
    },
    finish(hashes: CheckpointHashes) {
      return hash.update(JSON.stringify([hashes.files, hashes.routes])).digest('hex');
    },
  };
}

export function readHashes(file: string, model: BuildModel, rels: string[]): CheckpointHashes | undefined {
  const saved = tryReadJson<CheckpointHashes & { schema: string; checksum: string }>(file);
  if (saved?.schema !== SCHEMA || !Array.isArray(saved.files) || saved.files.length !== rels.length || !saved.routes)
    return;
  const checksum = checkpointChecksum(model, rels);
  for (const rel of rels) checksum.add(fs.readFileSync(path.join(model.root, rel)));
  if (saved.checksum === checksum.finish(saved)) return saved;
}

export function writeHashes(
  file: string,
  checksum: ReturnType<typeof checkpointChecksum>,
  hashes: CheckpointHashes,
): void {
  fs.writeFileSync(file, JSON.stringify({ schema: SCHEMA, ...hashes, checksum: checksum.finish(hashes) }) + '\n');
}
