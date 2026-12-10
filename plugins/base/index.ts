import { Plugin, PluginContext, Rect, Circle, Ellipse, Line, Text, Group, Edit, SvgValue } from "../../src/api";
import { StandardShape } from "./StandardShape";
import { BuiltinCommand } from "./BuiltinCommand";
import { Edits } from "./Edits";

class Builtins implements Plugin {
  activate(ctx: PluginContext): void {
    for (const Type of [Rect, Circle, Ellipse, Line, Text, Group]) {
      const tag = new Type("sample").tag;
      ctx.register("shapes", new StandardShape(tag, Type));
    }
    const command = (...args: ConstructorParameters<typeof BuiltinCommand>) =>
      ctx.register("commands", new BuiltinCommand(...args));
    const edit = (syntax: string, min: number, max: number, operation: Edit) =>
      command(syntax, min, max, (s, args) => s.edit(operation, args));

    command("init [w] [h]", 0, 2, (s, [w, h]) => s.init(SvgValue.number(w ?? "800"), SvgValue.number(h ?? "600")));
    command("read <file.svg>", 1, 1, (s, [path]) => s.read(path!));
    command("save [file.svg]", 0, 1, (s, [path]) => s.save(path));
    command("canvas [w] [h]", 0, 2, (s, args) => {
      if (!args.length) return "canvas " + s.document.size;
      if (args.length !== 2) throw new Error("usage: canvas [w] [h]");
      return s.resize(SvgValue.number(args[0]!), SvgValue.number(args[1]!));
    });
    command("create <type> <id> [params...] [in <containerId>]", 2, Infinity,
      (s, args) => s.edit((doc, params) => Edits.create(s, doc, params), args));
    edit("delete <id>", 1, 1, Edits.delete);
    edit("move <id> <dx> <dy>", 3, 3, Edits.move);
    edit("scale <id> <factor>", 2, 2, Edits.scale);
    command("set <id> <attr> <value>", 3, 3, (s, args) => s.edit((doc, params) => Edits.set(s, doc, params), args));
    edit("group <newGid> <id1> [id2...]", 2, Infinity, Edits.group);
    edit("ungroup <gid>", 1, 1, Edits.ungroup);
    edit("addto <gid> <id>", 2, 2, Edits.addTo);
    edit("front <id>", 1, 1, (doc, [id]) => Edits.reorder(doc, id!, true));
    edit("back <id>", 1, 1, (doc, [id]) => Edits.reorder(doc, id!, false));
    command("tree [id]", 0, 1, (s, [id]) => s.tree(id));
    command("show <id>", 1, 1, (s, [id]) => {
      const { shape, parent } = s.document.locate(id!);
      return shape.details(s.document.parentLabel(parent));
    });
    command("help", 0, 0, s => s.help);
    command("undo", 0, 0, s => s.replay(false));
    command("redo", 0, 0, s => s.replay(true));
  }
}
export default new Builtins();
