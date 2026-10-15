import type { Graph } from '../Graph/Graph.js';
/** File operations injected into lifecycle commands and retained by each backing Document. */
export interface DocumentStore {
  read(path: string): { readonly graph: Graph; readonly warnings: readonly string[] };
  save(graph: Graph, path: string): void;
}
