import { Document } from '../domain/Document.js';
import { SvgStorage } from '../persistence/SvgStorage.js';
import type { Action } from './Action.js';
import { EditAction } from './EditAction.js';
export class Session {
  private activeDocument?: Document;
  private activeFilePath?: string;
  private history: EditAction[] = [];
  private cursor = 0;
  private blocked = false;
  constructor(readonly storage = new SvgStorage()) {}
  get document(): Document {
    if (!this.activeDocument) throw new Error("no document. use 'init' or 'read' first");
    return this.activeDocument;
  }
  get filePath(): string | undefined { return this.activeFilePath; }
  get historyCursor(): number { return this.cursor; }
  get historyLength(): number { return this.history.length; }
  get historyBlocked(): boolean { return this.blocked; }
  replaceDocument(document: Document, path?: string): void { this.activeDocument = document; this.activeFilePath = path; }
  rememberPath(path: string): void { this.activeFilePath = path; }
  Execute(action: Action): string[] {
    const result = action.Execute(this);
    if (action instanceof EditAction) {
      this.history.splice(this.cursor); this.history.push(action); this.cursor++; this.blocked = false;
    } else if (action.historyPolicy === 'barrier') {
      this.history = []; this.cursor = 0; this.blocked = true;
    }
    return result;
  }
  Undo(): string[] {
    this.document;
    if (this.blocked) throw new Error('undo not allowed after io command');
    if (this.cursor === 0) throw new Error('nothing to undo');
    const result = this.history[this.cursor - 1]!.Revert(this); this.cursor--; return result;
  }
  Redo(): string[] {
    this.document;
    if (this.blocked) throw new Error('undo not allowed after io command');
    if (this.cursor === this.history.length) throw new Error('nothing to redo');
    const result = this.history[this.cursor]!.Execute(this); this.cursor++; return result;
  }
}
