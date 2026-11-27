import type { Command } from './Command.js';
import type { ShapeProvider, DetachedSubtree } from './ShapeProvider.js';
import type { ShapeConfig } from '../Graph/ShapeConfig.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { TreeDecorator } from './TreeDecorator.js';
import type { DocumentEvent } from './ModelView.js';

export interface ContributionTypes {
  commands: Command;
  shapes: ShapeProvider;
  attributes: AttributeHandler;
  decorators: TreeDecorator;
}
export type Category = keyof ContributionTypes;

/** Framework-owned registries. No module loading or optional implementation imports. */
export class ExtensionRegistry {
  private readonly entries: { [K in Category]: Map<string, ContributionTypes[K]> } = {
    commands: new Map(),
    shapes: new Map(),
    attributes: new Map(),
    decorators: new Map(),
  };
  private readonly listeners = new Set<(event: DocumentEvent) => void>();
  private current?: DocumentEvent;
  constructor(private readonly report: (message: string) => void = () => {}) {}
  has(category: Category, name: string): boolean {
    return this.entries[category].has(name);
  }
  register<K extends Category>(category: K, value: ContributionTypes[K]): void {
    this.validate(category, value);
    this.entries[category].set(value.name, value);
  }
  validate<K extends Category>(category: K, value: ContributionTypes[K]): void {
    if (!value || typeof value.name !== 'string' || !value.name.trim())
      throw new Error(`invalid registration: ${category}`);
    if (this.has(category, value.name))
      throw new Error(`duplicate registration: ${category}/${value.name}`);
    if (category === 'commands' && value.name === 'help')
      throw new Error('duplicate registration: commands/help');
    const methods = {
      commands: ['parse'],
      shapes: ['parse', 'create', 'read'],
      attributes: ['handles', 'prepare'],
      decorators: ['suffix'],
    };
    for (const method of methods[category])
      if (typeof (value as unknown as Record<string, unknown>)[method] !== 'function')
        throw new Error(`invalid registration: ${category}/${value.name}`);
    if (
      (category === 'commands' || category === 'shapes') &&
      typeof (value as Command).syntax !== 'string'
    )
      throw new Error(`invalid registration: ${category}/${value.name}`);
  }
  values<K extends Category>(category: K): readonly ContributionTypes[K][] {
    return [...this.entries[category].values()];
  }
  command(name: string): Command {
    const command = this.entries.commands.get(name);
    if (!command) throw new Error(`unknown command: ${name}`);
    return command;
  }
  shape(name: string): ShapeProvider {
    const provider = this.entries.shapes.get(name);
    if (!provider) throw new Error(`unknown shape type: ${name} (is the plugin loaded?)`);
    return provider;
  }
  create(id: string, config: ShapeConfig): DetachedSubtree {
    return this.shape(config.kind).create(id, config, this);
  }
  observe(listener: (event: DocumentEvent) => void): () => void {
    this.listeners.add(listener);
    if (this.current) this.deliver(listener, this.current);
    return () => {
      this.listeners.delete(listener);
    };
  }
  notify(event: DocumentEvent): void {
    this.current = event;
    for (const listener of this.listeners) this.deliver(listener, event);
  }
  private deliver(listener: (event: DocumentEvent) => void, event: DocumentEvent): void {
    try {
      listener(event);
    } catch (error) {
      this.report(
        `error: plugin observer failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
