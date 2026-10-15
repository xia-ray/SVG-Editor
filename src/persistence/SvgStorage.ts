import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { Document } from '../domain/Document.js';
import { SvgCodec } from './SvgCodec.js';
import { ImportResult } from './ImportResult.js';
export class SvgStorage {
  constructor(private readonly codec = new SvgCodec()) {}
  read(path: string): ImportResult {
    let xml: string;
    try { xml = readFileSync(path, 'utf8'); } catch { throw new Error(`cannot read file: ${path}`); }
    return this.codec.decode(xml);
  }
  save(document: Document, path: string): void {
    const xml = this.codec.encode(document); const temporary = `${path}.${randomUUID()}.tmp`;
    try { writeFileSync(temporary, xml, { encoding: 'utf8', flag: 'wx' }); renameSync(temporary, path); }
    catch { throw new Error(`cannot write file: ${path}`); }
    finally { try { unlinkSync(temporary); } catch { /* Already renamed, or creation failed. */ } }
  }
}
