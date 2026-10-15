import type { Graph } from '../Graph/Graph.js';
import type { DocumentStore } from './DocumentStore.js';
/** Backing document bound to one session; successful saves may update its path, never its identity. */
export class Document {
  constructor(
    private filePath: string | undefined,
    private readonly storage: DocumentStore,
  ) {}
  get path(): string | undefined {
    return this.filePath;
  }
  /** Commit the destination path only after the underlying atomic write succeeds. */
  save(graph: Graph, path = this.filePath): void {
    if (!path) throw new Error('no file path. use save <file.svg>');
    this.storage.save(graph, path);
    this.filePath = path;
  }
}
