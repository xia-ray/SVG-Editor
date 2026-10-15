import type { Document } from '../domain/Document.js';
export class ImportResult {
  constructor(readonly document: Document, readonly warnings: readonly string[]) {}
}
