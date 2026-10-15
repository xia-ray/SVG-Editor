import { OrderAction } from './OrderAction.js';
/** Move a shape to the beginning of its sibling list, behind its siblings. */
export class BackAction extends OrderAction {
  constructor(id: string) {
    super(id, false);
  }
}
