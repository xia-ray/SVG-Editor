import type { Graph } from '../Graph/Graph.js';
/** A fully validated import plus warnings to emit after successful installation. */
export interface ImportResult {
  readonly graph: Graph;
  readonly warnings: readonly string[];
}
