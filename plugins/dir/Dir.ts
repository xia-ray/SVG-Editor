import type { Command } from "../../src/api";
import type { Directory } from "./Directory";

export class Dir implements Command {
  readonly name = "dir";
  readonly syntax = "dir";
  readonly min = 0;
  readonly max = 0;

  constructor(private readonly directory: Directory) {}

  run(): string {
    const path = this.directory.cwd();
    try {
      const entries = this.directory.entries(path).filter(e => e.name !== "." && e.name !== "..");
      entries.sort((a, b) => Number(b.directory) - Number(a.directory) ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      return entries.map(e => (e.directory ? "[DIR]" : "[FILE]") + "  " + e.name).join("\n") || "(empty directory)";
    } catch { throw new Error("cannot read directory: " + path); }
  }
}
