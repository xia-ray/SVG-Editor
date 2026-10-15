import type { Action } from '../Action.js';
export class HelpAction implements Action {
  readonly historyPolicy = 'preserve' as const;
  constructor(private readonly syntax: readonly string[]) {}
  Execute(): string[] { return [...this.syntax]; }
}
