import { AttributeHandler, Category, Contributions, Manifest, Plugin, PluginContext, ShapeProvider } from "./contracts";
import { Shape } from "../model/Shape";

const categories = ["shapes", "commands", "decorators", "attributes"] as const;

export class Registry {
  private readonly items: { [K in Category]: Map<string, Contributions[K]> } = {
    shapes: new Map(), commands: new Map(), decorators: new Map(), attributes: new Map(),
  };

  list<K extends Category>(category: K): readonly Contributions[K][] {
    return [...this.items[category].values()];
  }

  command(name: string) { return this.items.commands.get(name); }

  shape(name: string): ShapeProvider {
    const provider = this.items.shapes.get(name);
    if (!provider) throw new Error("unknown shape type: " + name + " (is the plugin loaded?)");
    return provider;
  }

  reader(tag: string, kind?: string): ShapeProvider {
    const provider = kind && this.items.shapes.get(kind);
    return provider && provider.tag === tag ? provider : this.shape(tag);
  }

  handler(shape: Shape, attr: string): AttributeHandler | undefined {
    const matches = this.list("attributes").filter(item => item.handles(shape, attr));
    if (matches.length > 1) throw new Error("ambiguous attribute handlers: " + attr);
    return matches[0];
  }

  install(manifest: Manifest, plugin: Plugin, options?: unknown): void {
    const pending: (() => void)[] = [];
    const registered = new Set<string>();
    let duplicate = "";
    let open = true;
    const register: PluginContext["register"] = <K extends Category>(category: K, item: Contributions[K]) => {
      if (!open || !categories.includes(category) || !item?.name) throw new Error("invalid registration");
      const methods = {
        shapes: ["create", "empty"], commands: ["run"], attributes: ["handles", "apply"], decorators: ["suffix"],
      }[category];
      if (typeof item.name !== "string" || !methods.every(key => typeof Reflect.get(item, key) === "function")) {
        throw new Error("invalid registration: " + category + "/" + item.name);
      }
      const key = category + "/" + item.name;
      if (this.items[category].has(item.name) || registered.has(key)) {
        duplicate = "duplicate registration: " + key;
        throw new Error(duplicate);
      }
      registered.add(key);
      pending.push(() => this.items[category].set(item.name, item));
    };
    try {
      const result: unknown = plugin.activate({ register }, options);
      if (result !== undefined) {
        // Drain a rejected asynchronous activation after rejecting its transaction.
        if (result instanceof Promise) void result.catch(() => {});
        throw new Error("activate must return void synchronously");
      }
    } catch (error) {
      if (duplicate) throw new Error(duplicate);
      throw new Error("plugin failed to activate: " + manifest.name + " (" + (error instanceof Error ? error.message : error) + ")");
    } finally { open = false; }
    if (duplicate) throw new Error(duplicate);
    const declarations = manifest.contributes ?? {};
    const valid = Object.entries(declarations).every(([key, names]) =>
      categories.some(c => c === key) && Array.isArray(names) && names.every(n => typeof n === "string"));
    const declared = valid ? categories.flatMap(c => (declarations[c] ?? []).map(n => c + "/" + n)).sort() : ["invalid manifest"];
    const actual = [...registered].sort();
    if (!valid || JSON.stringify(declared) !== JSON.stringify(actual)) {
      throw new Error("plugin manifest mismatch: " + manifest.name + " (declared: " + declared.join(", ") + ", registered: " + actual.join(", ") + ")");
    }
    for (const commit of pending) commit();
  }
}
