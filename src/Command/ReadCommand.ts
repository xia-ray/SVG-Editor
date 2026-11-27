import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { Session } from '../Session/Session.js';
import { Document } from '../Document/Document.js';
import type { DocumentStore } from '../Document/DocumentStore.js';
import type { Command } from './Command.js';
/** Validate a file first, then return a new session without modifying the previous one. */
export class ReadCommand implements Command {
  constructor(
    private readonly path: string,
    private readonly extensions = new ExtensionRegistry(),
  ) {}
  Execute(
    _session: Session | null,
    storage: DocumentStore,
  ): { session: Session; output: string[] } {
    const imported = storage.read(this.path);
    const document = new Document(this.path, storage);
    return {
      session: new Session(imported.graph, document, this.extensions),
      output: [...imported.warnings, `read ${this.path} (${imported.graph.size} elements)`],
    };
  }
}
