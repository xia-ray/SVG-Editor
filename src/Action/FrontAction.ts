import { OrderAction } from './OrderAction.js';
/** Move a shape to the end of its sibling list, where SVG paints it last. */
export class FrontAction extends OrderAction {
  constructor(id: string) {
    super(id, true);
  }
}
