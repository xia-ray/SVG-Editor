import type { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { Graph } from '../Graph/Graph.js';
import { encodeSvg, decodeSvg } from './SvgCodec.js';
import type { ImportResult } from './ImportResult.js';
/** Read and validate a file without changing any session state. */
export function readSvg(path: string, registry: ExtensionRegistry): ImportResult {
  let xml: string;
  try {
    xml = readFileSync(path, 'utf8');
  } catch {
    throw new Error(`cannot read file: ${path}`);
  }
  return decodeSvg(xml, registry);
}
/** Reuse XML caches, then write a complete sibling temporary file and atomically replace the target. */
export function saveSvg(graph: Graph, path: string): void {
  const xml = encodeSvg(graph);
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, xml, { encoding: 'utf8', flag: 'wx' });
    renameSync(temporary, path);
  } catch {
    throw new Error(`cannot write file: ${path}`);
  } finally {
    try {
      unlinkSync(temporary);
    } catch {
      /* Already renamed, or creation failed. */
    }
  }
}
