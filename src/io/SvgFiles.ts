import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { Drawing } from "../model/Drawing";
import { SvgCodec } from "./SvgCodec";

export class SvgFiles {
  constructor(private readonly codec: SvgCodec) {}

  read(path: string): { drawing: Drawing; warnings: string[] } {
    let xml: string;
    try { xml = readFileSync(path, "utf8"); }
    catch { throw new Error("cannot read file: " + path); }
    return this.codec.decode(xml);
  }

  save(path: string, drawing: Drawing): void {
    const xml = this.codec.encode(drawing);
    const temp = join(dirname(path), ".svg-editor-" + randomUUID() + ".tmp");
    let created = false;
    try {
      const fd = openSync(temp, "wx");
      created = true;
      try { writeFileSync(fd, xml, "utf8"); }
      finally { closeSync(fd); }
      renameSync(temp, path);
      created = false;
    } catch {
      throw new Error("cannot write file: " + path);
    } finally {
      if (created) unlinkSync(temp);
    }
  }
}
