import type { Drawing } from "../model/Drawing";
import type { Shape } from "../model/Shape";
import type { Edit, Feedback } from "../commands/EditCommand";

export interface ShapeProvider {
  name: string;
  tag: string;
  create(id: string, args: readonly string[]): Shape;
  empty(id: string): Shape;
  validate?(shape: Shape): void;
}
export interface Command {
  name: string;
  syntax: string;
  min: number;
  max: number;
  run(session: Session, args: string[]): string;
}
export interface TreeDecorator {
  name: string;
  suffix(shape: Shape, drawing: Drawing, baseline: Drawing): string;
}
export interface AttributeHandler {
  name: string;
  handles(shape: Shape, attribute: string): boolean;
  apply(shape: Shape, attribute: string, value: string): Feedback;
}
export interface Session {
  readonly document: Drawing;
  readonly help: string;
  tree(id?: string): string;
  init(width: number, height: number): string;
  read(path: string): string;
  save(path?: string): string;
  resize(width: number, height: number): string;
  replay(redo: boolean): string;
  edit(operation: Edit, args: string[]): string;
  create(type: string, id: string, args: string[]): Shape;
  handler(shape: Shape, attr: string): AttributeHandler | undefined;
}
export interface Contributions {
  shapes: ShapeProvider;
  commands: Command;
  decorators: TreeDecorator;
  attributes: AttributeHandler;
}
export type Category = keyof Contributions;
export interface PluginContext {
  register<K extends Category>(category: K, item: Contributions[K]): void;
}
export interface Plugin {
  activate(ctx: PluginContext, options?: unknown): void;
}
export interface Manifest {
  name: string;
  contributes?: Partial<Record<Category, string[]>>;
}
