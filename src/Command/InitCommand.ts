import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { Session } from '../Session/Session.js';
import { Graph } from '../Graph/Graph.js';
import { Document } from '../Document/Document.js';
import type { DocumentStore } from '../Document/DocumentStore.js';
import type { Command } from './Command.js';
/** Create a new graph/document session. Initialization is a command, never a session action. */
export class InitCommand implements Command {
  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly extensions = new ExtensionRegistry(),
  ) {}
  Execute(
    _session: Session | null,
    storage: DocumentStore,
  ): { session: Session; output: string[] } {
    const graph = new Graph(this.width, this.height);
    const document = new Document(undefined, storage);
    return {
      session: new Session(graph, document, this.extensions),
      output: [`canvas ${graph.width}x${graph.height} created`],
    };
  }
}
