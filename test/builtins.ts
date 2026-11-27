/** Test composition root: legacy baseline tests explicitly assemble their built-ins here. */
import { createBuiltinRegistry } from '../src/Command/createBuiltinRegistry.js';
import { parseCommand as dispatch } from '../src/Cli/parseCommand.js';
import { decodeSvg as decode } from '../src/Document/SvgCodec.js';
import { readSvg as read } from '../src/Document/SvgStorage.js';
import { createShape as create } from '../src/Graph/ShapeFactory.js';
import type { ExtensionRegistry } from '../src/Extension/ExtensionRegistry.js';
import type { ShapeConfig } from '../src/Graph/ShapeConfig.js';

export const parseCommand = (
  line: string,
  print: (line: string) => void,
  registry = createBuiltinRegistry(),
) => dispatch(line, print, registry);
export const decodeSvg = (xml: string, registry = createBuiltinRegistry()) => decode(xml, registry);
export const readSvg = (path: string, registry = createBuiltinRegistry()) => read(path, registry);
export const createShape = (
  id: string,
  config: ShapeConfig,
  registry: ExtensionRegistry = createBuiltinRegistry(),
) => create(id, config, registry);
