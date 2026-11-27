import { parseShapeConfig, parseShapeAttr } from '../Cli/shapeArguments.js';
import type { Command } from '../Command/Command.js';
import type { CommandArgument } from '../Cli/CommandArgument.js';
import { InitCommand } from '../Command/InitCommand.js';
import { ReadCommand } from '../Command/ReadCommand.js';
import { SessionCommand } from '../Command/SessionCommand.js';
import { countArguments, numberArgument } from '../Cli/arguments.js';
import type { Action } from '../Action/Action.js';
import { SaveAction } from '../Action/SaveAction.js';
import { ResizeCanvasAction } from '../Action/ResizeCanvasAction.js';
import { QueryCanvasAction } from '../Action/QueryCanvasAction.js';
import { CreateAction } from '../Action/CreateAction.js';
import { DeleteAction } from '../Action/DeleteAction.js';
import { MoveAction } from '../Action/MoveAction.js';
import { ScaleAction } from '../Action/ScaleAction.js';
import { SetAction } from '../Action/SetAction.js';
import { GroupAction } from '../Action/GroupAction.js';
import { UngroupAction } from '../Action/UngroupAction.js';
import { AddToAction } from '../Action/AddToAction.js';
import { FrontAction } from '../Action/FrontAction.js';
import { BackAction } from '../Action/BackAction.js';
import { TreeAction } from '../Action/TreeAction.js';
import { ShowAction } from '../Action/ShowAction.js';
import { UndoAction } from '../Action/UndoAction.js';
import { RedoAction } from '../Action/RedoAction.js';

import { ExtensionRegistry } from '../Extension/ExtensionRegistry.js';
import { CommandDefinition as RegisteredCommand } from './CommandDefinition.js';

export function registerBuiltinCommands(registry: ExtensionRegistry): void {
  interface CommandDefinition {
    syntax: string;
    min: number;
    max: number;
    build: (args: string[], tokens: readonly CommandArgument[]) => Command;
  }
  interface ActionDefinition {
    syntax: string;
    min: number;
    max: number;
    build: (args: string[], tokens: readonly CommandArgument[]) => Action;
  }
  // Concrete actions are constructed only here; commands hold the Action interface.
  const actionDefinitions: ReadonlyMap<string, ActionDefinition> = new Map<
    string,
    ActionDefinition
  >([
    [
      'save',
      {
        syntax: 'save [file.svg]',
        min: 0,
        max: 1,
        build: (a) => new SaveAction(a[0]),
      },
    ],
    [
      'canvas',
      {
        syntax: 'canvas [w h]',
        min: 0,
        max: 2,
        build: (a) => {
          if (!a.length) return new QueryCanvasAction();
          countArguments(a, 2, 2, 'canvas [w h]');
          return new ResizeCanvasAction(numberArgument(a[0]!), numberArgument(a[1]!));
        },
      },
    ],
    [
      'create',
      {
        syntax: 'create <type> <id> [params...] [in <containerId>]',
        min: 2,
        max: Infinity,
        build: (a, tokens) => {
          let parentId: string | null = null;
          if (tokens.length >= 4 && tokens.at(-2)!.value === 'in' && !tokens.at(-2)!.quoted) {
            parentId = a.at(-1)!;
            a = a.slice(0, -2);
          }
          return new CreateAction(
            a[1]!,
            parseShapeConfig(a[0]!, a.slice(2), registry),
            parentId,
            registry,
          );
        },
      },
    ],
    ['delete', { syntax: 'delete <id>', min: 1, max: 1, build: (a) => new DeleteAction(a[0]!) }],
    [
      'move',
      {
        syntax: 'move <id> <dx> <dy>',
        min: 3,
        max: 3,
        build: (a) => new MoveAction(a[0]!, numberArgument(a[1]!), numberArgument(a[2]!)),
      },
    ],
    [
      'scale',
      {
        syntax: 'scale <id> <factor>',
        min: 2,
        max: 2,
        build: (a) => new ScaleAction(a[0]!, numberArgument(a[1]!)),
      },
    ],
    [
      'set',
      {
        syntax: 'set <id> <attr> <value>',
        min: 3,
        max: 3,
        build: (a) => {
          try {
            parseShapeAttr(a[1]!, a[2]!);
          } catch (error) {
            if (!(error instanceof Error) || !error.message.startsWith('unknown attribute:'))
              throw error;
          }
          return new SetAction(a[0]!, a[1]!, a[2]!);
        },
      },
    ],
    [
      'group',
      {
        syntax: 'group <newGid> <id1> [id2...]',
        min: 2,
        max: Infinity,
        build: (a) => new GroupAction(a[0]!, a.slice(1)),
      },
    ],
    [
      'ungroup',
      { syntax: 'ungroup <gid>', min: 1, max: 1, build: (a) => new UngroupAction(a[0]!) },
    ],
    [
      'addto',
      { syntax: 'addto <gid> <id>', min: 2, max: 2, build: (a) => new AddToAction(a[0]!, a[1]!) },
    ],
    ['front', { syntax: 'front <id>', min: 1, max: 1, build: (a) => new FrontAction(a[0]!) }],
    ['back', { syntax: 'back <id>', min: 1, max: 1, build: (a) => new BackAction(a[0]!) }],
    ['tree', { syntax: 'tree [id]', min: 0, max: 1, build: (a) => new TreeAction(a[0]) }],
    ['show', { syntax: 'show <id>', min: 1, max: 1, build: (a) => new ShowAction(a[0]!) }],
    ['undo', { syntax: 'undo', min: 0, max: 0, build: () => new UndoAction() }],
    ['redo', { syntax: 'redo', min: 0, max: 0, build: () => new RedoAction() }],
  ]);

  const definitions = new Map<string, CommandDefinition>([
    [
      'init',
      {
        syntax: 'init [w] [h]',
        min: 0,
        max: 2,
        build: (a) =>
          new InitCommand(
            a[0] === undefined ? 800 : numberArgument(a[0]),
            a[1] === undefined ? 600 : numberArgument(a[1]),
            registry,
          ),
      },
    ],
    [
      'read',
      {
        syntax: 'read <file.svg>',
        min: 1,
        max: 1,
        build: (a) => new ReadCommand(a[0]!, registry),
      },
    ],
  ]);
  for (const [name, definition] of actionDefinitions) {
    definitions.set(name, {
      ...definition,
      build: (args, tokens) => new SessionCommand(definition.build(args, tokens)),
    });
  }

  for (const [name, definition] of definitions)
    registry.register(
      'commands',
      new RegisteredCommand(
        name,
        definition.syntax,
        definition.min,
        definition.max,
        definition.build,
      ),
    );
}
