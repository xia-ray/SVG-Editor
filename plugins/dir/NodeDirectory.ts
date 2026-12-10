import { readdirSync } from "node:fs";
import { Directory, DirectoryEntry } from "./Directory";

export class NodeDirectory implements Directory {
  cwd(): string { return process.cwd(); }

  entries(path: string): DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true })
      .map(entry => ({ name: entry.name, directory: entry.isDirectory() }));
  }
}
