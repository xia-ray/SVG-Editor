import { Drawing } from "../model/Drawing";
import { SvgValue } from "../model/SvgValue";
import { SvgFiles } from "../io/SvgFiles";
import { Edit, EditCommand } from "./EditCommand";
import { Edits } from "./Edits";

interface Entry {
  syntax: string;
  run: (args: string[]) => string;
}

export class Editor {
  private readonly commands = new Map<string, Entry>();
  private current?: Drawing;
  private path?: string;
  private historyLocked = true;
  private readonly past: EditCommand[] = [];
  private readonly future: EditCommand[] = [];

  constructor(private readonly files = new SvgFiles()) {
    this.register("init [w] [h]", 0, 2, ([w, h]) => {
      const doc = new Drawing(SvgValue.number(w ?? "800"), SvgValue.number(h ?? "600"));
      this.current = doc;
      this.path = undefined;
      this.barrier();
      return "canvas " + doc.size + " created";
    });
    this.register("read <file.svg>", 1, 1, ([path]) => {
      const { drawing, warnings } = this.files.read(path!);
      this.current = drawing;
      this.path = path;
      this.barrier();
      return [...warnings, "read " + path + " (" + drawing.count + " elements)"].join("\n");
    });
    this.register("save [file.svg]", 0, 1, ([file]) => {
      const doc = this.document;
      const path = file ?? this.path;
      if (!path) throw new Error("no file path. use 'save <file.svg>' first");
      this.files.save(path, doc);
      this.path ??= path;
      this.barrier();
      return "saved to " + path + " (" + doc.count + " elements)";
    });
    this.register("canvas [w] [h]", 0, 2, args => {
      const doc = this.document;
      if (!args.length) return "canvas " + doc.size;
      if (args.length !== 2) throw new Error("usage: canvas [w] [h]");
      doc.resize(SvgValue.number(args[0]!), SvgValue.number(args[1]!));
      this.barrier();
      return "canvas resized to " + doc.size;
    });
    this.edit("create <type> <id> [params...] [in <containerId>]", 2, Infinity, Edits.create);
    this.edit("delete <id>", 1, 1, Edits.delete);
    this.edit("move <id> <dx> <dy>", 3, 3, Edits.move);
    this.edit("scale <id> <factor>", 2, 2, Edits.scale);
    this.edit("set <id> <attr> <value>", 3, 3, Edits.set);
    this.edit("group <newGid> <id1> [id2...]", 2, Infinity, Edits.group);
    this.edit("ungroup <gid>", 1, 1, Edits.ungroup);
    this.edit("addto <gid> <id>", 2, 2, Edits.addTo);
    this.edit("front <id>", 1, 1, (doc, [id]) => Edits.reorder(doc, id!, true));
    this.edit("back <id>", 1, 1, (doc, [id]) => Edits.reorder(doc, id!, false));
    this.register("tree [id]", 0, 1, ([id]) => this.document.tree(id));
    this.register("show <id>", 1, 1, ([id]) => {
      const { shape, parent } = this.document.locate(id!);
      return shape.details(this.document.parentLabel(parent));
    });
    this.register("help", 0, 0, () => [...this.commands.values()].map(entry => entry.syntax).join("\n"));
    this.register("undo", 0, 0, () => this.replay(false));
    this.register("redo", 0, 0, () => this.replay(true));
  }

  private get document(): Drawing {
    if (!this.current) throw new Error("no document. use 'init' or 'read' first");
    return this.current;
  }

  private register(syntax: string, min: number, max: number, run: Entry["run"]): void {
    this.commands.set(syntax.split(" ")[0]!, { syntax, run: args => {
      if (args.length < min || args.length > max) throw new Error("usage: " + syntax);
      return run(args);
    } });
  }

  private edit(syntax: string, min: number, max: number, operation: Edit): void {
    this.register(syntax, min, max, args => {
      const command = new EditCommand(this.document, operation, args);
      const { drawing, message } = command.execute();
      this.current = drawing;
      this.past.push(command);
      this.future.length = 0;
      this.historyLocked = false;
      return message;
    });
  }

  private barrier(): void {
    this.past.length = this.future.length = 0;
    this.historyLocked = true;
  }

  private replay(redo: boolean): string {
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
    const entry = this.commands.get(name!);
    if (!entry) throw new Error("unknown command: " + name);
    return entry.run(args);
  }
}
