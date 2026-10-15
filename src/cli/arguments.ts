/** Validate numeric command arguments before an action reaches a session. */
export function numberArgument(value: string): number {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value)))
    throw new Error(`invalid number: ${value}`);
  return Number(value);
}
/** Report a consistent usage error at the command-to-action boundary. */
export function countArguments(
  args: readonly string[],
  min: number,
  max: number,
  syntax: string,
): void {
  if (args.length < min || args.length > max) throw new Error(`usage: ${syntax}`);
}
