import type { DocumentStore } from '../Document/DocumentStore.js';
import type { Session } from '../Session/Session.js';
/** An executable request that either creates a session or operates on the current one. */
export interface Command {
  Execute(
    session: Session | null,
    storage: DocumentStore,
  ): { readonly session: Session | null; readonly output: string[] };
}
