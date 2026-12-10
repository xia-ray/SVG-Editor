import { Drawing } from "../model/Drawing";
import { Shape } from "../model/Shape";
import { SvgFiles } from "../io/SvgFiles";
import { Registry } from "../api/Registry";
import { Session } from "../api/contracts";
import { Edit, EditCommand } from "./EditCommand";

export class Editor implements Session {
  private current?: Drawing;
  private saved?: Drawing;
  private path?: string;
  private historyLocked = true;
  private readonly past: EditCommand[] = [];
  private readonly future: EditCommand[] = [];

  constructor(private readonly registry: Registry, private readonly files: SvgFiles) {}

  get help(): string { return this.registry.list("commands").map(c => c.syntax).join("\n"); }

  init(width: number, height: number): string {
    const doc = new Drawing(width, height);
    this.current = this.saved = doc;
    this.path = undefined;
    this.barrier();
    return "canvas " + doc.size + " created";
  }

  read(path: string): string {
    const { drawing, warnings } = this.files.read(path);
    this.current = this.saved = drawing;
    this.path = path;
    this.barrier();
    return [...warnings, "read " + path + " (" + drawing.count + " elements)"].join("\n");
  }

  save(file?: string): string {
    const doc = this.document;
    const path = file ?? this.path;
    if (!path) throw new Error("no file path. use 'save <file.svg>' first");
    this.files.save(path, doc);
    this.path ??= path;
    this.saved = doc;
    this.barrier();
    return "saved to " + path + " (" + doc.count + " elements)";
  }

  resize(width: number, height: number): string {
    const doc = this.document.clone();
    doc.resize(width, height);
    this.current = doc;
    this.barrier();
    return "canvas resized to " + doc.size;
  }

  create(type: string, id: string, args: string[]): Shape {
    const provider = this.registry.shape(type);
    const shape = provider.create(id, args);
    if (shape.id !== id || shape.kind !== type || shape.tag !== provider.tag) throw new Error("invalid shape provider: " + type);
    return shape;
  }

  handler(shape: Shape, attr: string) { return this.registry.handler(shape, attr); }

  tree(id?: string): string {
    const doc = this.document;
    const decorators = this.registry.list("decorators");
    return doc.tree(id, shape => decorators.map(d => {
      const label = d.suffix(shape, doc, this.saved!);
      if (typeof label !== "string" || /[\r\n]/.test(label)) throw new Error("invalid tree decoration: " + d.name);
      return label ? " " + label : "";
    }).join(""));
  }

  edit(operation: Edit, args: string[]): string {
    const command = new EditCommand(this.document, operation, args);
    const { drawing, message } = command.execute();
    const validate = (node: Shape): void => {
      this.registry.shape(node.kind).validate?.(node);
      node.children.forEach(validate);
    };
    drawing.root.children.forEach(validate);
    this.current = drawing;
    this.past.push(command);
    this.future.length = 0;
    this.historyLocked = false;
    return message;
  }

  get document(): Drawing {
    if (!this.current) throw new Error("no document. use 'init' or 'read' first");
    return this.current;
  }

  private barrier(): void {
    this.past.length = this.future.length = 0;
    this.historyLocked = true;
  }

  replay(redo: boolean): string {
    if (!this.current) throw new Error("no document. use 'init' or 'read' first");
    if (this.historyLocked) throw new Error("undo not allowed after io command");
    const command = (redo ? this.future : this.past).pop();
    if (!command) throw new Error("nothing to " + (redo ? "redo" : "undo"));
    const { drawing, message } = redo ? command.redo() : command.undo();
    (redo ? this.past : this.future).push(command);
    this.current = drawing;
    return message;
  }

  execute([name, ...args]: string[]): string {
    const command = this.registry.command(name!);
    if (!command) throw new Error("unknown command: " + name);
    if (args.length < command.min || args.length > command.max) throw new Error("usage: " + command.syntax);
    const output = command.run(this, args);
    if (typeof output !== "string") throw new Error("invalid command result: " + name);
    return output;
  }
}
