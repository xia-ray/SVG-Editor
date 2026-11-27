import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import type { Graph } from '../Graph/Graph.js';
import type { Document } from '../Document/Document.js';
import { isReversible } from '../Action/Action.js';
import type { Action, ReversibleAction } from '../Action/Action.js';
/** Own history for one fixed graph/document pair; replacement requires a new Session. */
export class Session {
  private history: ReversibleAction[] = [];
  private cursor = 0;
  private blocked = true;
  constructor(
    readonly graph: Graph,
    readonly document: Document,
    readonly extensions = new ExtensionRegistry(),
  ) {
    extensions.notify({ type: 'opened', document: graph.view() });
  }
  get historyCursor(): number {
    return this.cursor;
  }
  get historyLength(): number {
    return this.history.length;
  }
  get historyBlocked(): boolean {
    return this.blocked;
  }
  /** Apply history changes only after a successful action. Session resources are never reassigned. */
  Execute(action: Action): string[] {
    if (action.historyPolicy === 'edit' && !isReversible(action))
      throw new Error('editing action must implement Revert');
    const result = action.Execute(this);
    if (isReversible(action)) {
      // Successful edits discard the redo branch; failed edits leave it intact.
      this.history.splice(this.cursor);
      this.history.push(action);
      this.cursor++;
      this.blocked = false;
    } else if (action.historyPolicy === 'barrier') {
      this.history = [];
      this.cursor = 0;
      this.blocked = true;
    }
    if (action.historyPolicy === 'edit' || action.historyPolicy === 'barrier')
      this.extensions.notify({ type: 'changed', document: this.graph.view() });
    return result;
  }
  /** Revert the current history entry without changing either resource identity. */
  Undo(): string[] {
    if (this.blocked) throw new Error('undo not allowed after io command');
    if (this.cursor === 0) throw new Error('nothing to undo');
    const result = this.history[this.cursor - 1]!.Revert(this);
    this.cursor--;
    this.extensions.notify({ type: 'changed', document: this.graph.view() });
    return result;
  }
  /** Re-execute an existing entry; redo does not append a new history entry. */
  Redo(): string[] {
    if (this.blocked) throw new Error('undo not allowed after io command');
    if (this.cursor === this.history.length) throw new Error('nothing to redo');
    const result = this.history[this.cursor]!.Execute(this);
    this.cursor++;
    this.extensions.notify({ type: 'changed', document: this.graph.view() });
    return result;
  }
}
