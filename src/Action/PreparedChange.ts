/** A validated batch of core-owned replacements; never supplied by a plugin. */
export class PreparedChange {
  constructor(private readonly replacements: readonly (() => void)[]) {}
  commit(): void {
    for (const replace of this.replacements) replace();
  }
}
