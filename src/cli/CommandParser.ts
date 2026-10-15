import type { Action } from '../application/Action.js';
import { Arguments } from '../application/Arguments.js';
import { Lexer } from './Lexer.js';
import type { Token } from './Token.js';
import { InitAction } from '../application/actions/InitAction.js';
import { ReadAction } from '../application/actions/ReadAction.js';
import { SaveAction } from '../application/actions/SaveAction.js';
import { ResizeCanvasAction } from '../application/actions/ResizeCanvasAction.js';
import { QueryCanvasAction } from '../application/actions/QueryCanvasAction.js';
import { CreateAction } from '../application/actions/CreateAction.js';
import { DeleteAction } from '../application/actions/DeleteAction.js';
import { MoveAction } from '../application/actions/MoveAction.js';
import { ScaleAction } from '../application/actions/ScaleAction.js';
import { SetAction } from '../application/actions/SetAction.js';
import { GroupAction } from '../application/actions/GroupAction.js';
import { UngroupAction } from '../application/actions/UngroupAction.js';
import { AddToAction } from '../application/actions/AddToAction.js';
import { FrontAction } from '../application/actions/FrontAction.js';
import { BackAction } from '../application/actions/BackAction.js';
import { TreeAction } from '../application/actions/TreeAction.js';
import { ShowAction } from '../application/actions/ShowAction.js';
import { HelpAction } from '../application/actions/HelpAction.js';
import { UndoAction } from '../application/actions/UndoAction.js';
import { RedoAction } from '../application/actions/RedoAction.js';
interface CommandDefinition {
  syntax: string;
  min: number;
  max: number;
  build: (args: string[], tokens: readonly Token[]) => Action;
}
export class CommandParser {
  private readonly lexer = new Lexer();
  // The sole command-name dispatch point; pending command registry refactoring.
  private readonly commands: ReadonlyMap<string, CommandDefinition> = new Map<string, CommandDefinition>([
    ['init', { syntax: 'init [w] [h]', min: 0, max: 2, build: a => new InitAction(a[0] === undefined ? 800 : Arguments.number(a[0]), a[1] === undefined ? 600 : Arguments.number(a[1])) }],
    ['read', { syntax: 'read <file.svg>', min: 1, max: 1, build: a => new ReadAction(a[0]!) }],
    ['save', { syntax: 'save [file.svg]', min: 0, max: 1, build: a => new SaveAction(a[0]) }],
    ['canvas', { syntax: 'canvas [w h]', min: 0, max: 2, build: a => {
      if (!a.length) return new QueryCanvasAction();
      Arguments.count(a, 2, 2, 'canvas [w h]'); return new ResizeCanvasAction(Arguments.number(a[0]!), Arguments.number(a[1]!));
    } }],
    ['create', { syntax: 'create <type> <id> [params...] [in <containerId>]', min: 2, max: Infinity, build: (a, tokens) => {
      let parentId: string | null = null;
      if (tokens.length >= 4 && tokens.at(-2)!.value === 'in' && !tokens.at(-2)!.quoted) { parentId = a.at(-1)!; a = a.slice(0, -2); }
      return new CreateAction(a[0]!, a[1]!, a.slice(2), parentId);
    } }],
    ['delete', { syntax: 'delete <id>', min: 1, max: 1, build: a => new DeleteAction(a[0]!) }],
    ['move', { syntax: 'move <id> <dx> <dy>', min: 3, max: 3, build: a => new MoveAction(a[0]!, Arguments.number(a[1]!), Arguments.number(a[2]!)) }],
    ['scale', { syntax: 'scale <id> <factor>', min: 2, max: 2, build: a => new ScaleAction(a[0]!, Arguments.number(a[1]!)) }],
    ['set', { syntax: 'set <id> <attr> <value>', min: 3, max: 3, build: a => new SetAction(a[0]!, a[1]!, a[2]!) }],
    ['group', { syntax: 'group <newGid> <id1> [id2...]', min: 2, max: Infinity, build: a => new GroupAction(a[0]!, a.slice(1)) }],
    ['ungroup', { syntax: 'ungroup <gid>', min: 1, max: 1, build: a => new UngroupAction(a[0]!) }],
    ['addto', { syntax: 'addto <gid> <id>', min: 2, max: 2, build: a => new AddToAction(a[0]!, a[1]!) }],
    ['front', { syntax: 'front <id>', min: 1, max: 1, build: a => new FrontAction(a[0]!) }],
    ['back', { syntax: 'back <id>', min: 1, max: 1, build: a => new BackAction(a[0]!) }],
    ['tree', { syntax: 'tree [id]', min: 0, max: 1, build: a => new TreeAction(a[0]) }],
    ['show', { syntax: 'show <id>', min: 1, max: 1, build: a => new ShowAction(a[0]!) }],
    ['help', { syntax: 'help', min: 0, max: 0, build: () => new HelpAction([...this.commands.values()].map(command => command.syntax).concat([
      'create rect <id> <x> <y> <w> <h> [fill] [in <containerId>]',
      'create circle <id> <cx> <cy> <r> [fill] [in <containerId>]',
      'create ellipse <id> <cx> <cy> <rx> <ry> [fill] [in <containerId>]',
      'create line <id> <x1> <y1> <x2> <y2> [stroke] [in <containerId>]',
      'create text <id> <x> <y> "content" [in <containerId>]',
      'create g <id> [in <containerId>]',
    ])) }],
    ['undo', { syntax: 'undo', min: 0, max: 0, build: () => new UndoAction() }],
    ['redo', { syntax: 'redo', min: 0, max: 0, build: () => new RedoAction() }],
  ]);
  parse(line: string): Action | undefined {
    const tokens = this.lexer.tokenize(line); if (!tokens.length) return undefined;
    const name = tokens[0]!.value; const definition = this.commands.get(name);
    if (!definition) throw new Error(`unknown command: ${name}`);
    const args = tokens.slice(1); const values = args.map(token => token.value);
    Arguments.count(values, definition.min, definition.max, definition.syntax);
    return definition.build(values, args);
  }
}
