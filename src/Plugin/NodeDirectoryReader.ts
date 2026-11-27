import { readdirSync } from 'node:fs';
import type { DirectoryReader, DirectoryEntry } from '../Extension/DirectoryReader.js';
/** Object adapter: translate Node Dirents to the plugin's directory-access contract. */
export class NodeDirectoryReader implements DirectoryReader {
  read(path: string): readonly DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      kind: entry.isDirectory()
        ? 'directory'
        : entry.isFile()
          ? 'file'
          : entry.isSymbolicLink()
            ? 'link'
            : 'other',
    }));
  }
}
