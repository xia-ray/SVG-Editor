import { ContainerShape } from './ContainerShape.js';
import { GroupConfig } from '../GroupConfig.js';
/** Ordinary SVG grouping uses the shared public container behavior. */
export class Group extends ContainerShape {
  constructor(id: string, config = new GroupConfig()) {
    super(id, config);
  }
}
