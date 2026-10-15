/** Parsed argument text plus quoting information needed to distinguish syntax from content. */
export interface CommandArgument {
  readonly value: string;
  readonly quoted: boolean;
}
