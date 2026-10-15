import { parseShapeConfig, parseShapeAttr } from './shapeArguments.js';
import type { Command } from '../Command/Command.js';
import type { CommandArgument } from './CommandArgument.js';
import { InitCommand } from '../Command/InitCommand.js';
import { ReadCommand } from '../Command/ReadCommand.js';
import { SessionCommand } from '../Command/SessionCommand.js';
import { tokenize } from './tokenize.js';
import { countArguments, numberArgument } from './arguments.js';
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
const actionDefinitions: ReadonlyMap<string, ActionDefinition> = new Map<string, ActionDefinition>([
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
        return new CreateAction(a[1]!, parseShapeConfig(a[0]!, a.slice(2)), parentId);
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
      build: (a) => new SetAction(a[0]!, [parseShapeAttr(a[1]!, a[2]!)]),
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
  ['ungroup', { syntax: 'ungroup <gid>', min: 1, max: 1, build: (a) => new UngroupAction(a[0]!) }],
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
        ),
    },
  ],
  [
    'read',
    {
      syntax: 'read <file.svg>',
      min: 1,
      max: 1,
      build: (a) => new ReadCommand(a[0]!),
    },
  ],
]);
for (const [name, definition] of actionDefinitions) {
  definitions.set(name, {
    ...definition,
    build: (args, tokens) => new SessionCommand(definition.build(args, tokens)),
  });
}

/** Parse into an executable command. Help is printed here and never becomes a command or action. */
export function parseCommand(line: string, print: (message: string) => void): Command | undefined {
  const tokens = tokenize(line);
  if (!tokens.length) return undefined;
  const name = tokens[0]!.value;
  if (name === 'help') {
    countArguments(
      tokens.slice(1).map((token) => token.value),
      0,
      0,
      'help',
    );
    for (const definition of definitions.values()) print(definition.syntax);
    print('help');
    for (const syntax of [
      'create rect <id> <x> <y> <w> <h> [fill] [in <containerId>]',
      'create circle <id> <cx> <cy> <r> [fill] [in <containerId>]',
      'create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]',
      'create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]',
      'create text <id> <x> <y> "content" [in <containerId>]',
      'create g <id> [in <containerId>]',
    ])
      print(syntax);
    return undefined;
  }
  const definition = definitions.get(name);
  if (!definition) throw new Error(`unknown command: ${name}`);
  const args = tokens.slice(1);
  const values = args.map((argument) => argument.value);
  countArguments(values, definition.min, definition.max, definition.syntax);
  return definition.build(values, args);
}
