import type { CommandArgument } from './CommandArgument.js';
/** Split a CLI line, retaining quote information for suffix parsing and Windows paths. */
export function tokenize(line: string): CommandArgument[] {
  if (!line.trim() || line.trimStart().startsWith('#')) return [];
  const tokens: CommandArgument[] = [];
  let value = '';
  let inQuote = false;
  let quoted = false;
  let started = false;
  const flush = (): void => {
    if (started) tokens.push({ value, quoted });
    value = '';
    quoted = false;
    started = false;
  };
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuote = !inQuote;
      quoted = true;
      started = true;
    } else if (inQuote && ch === '\\' && (line[i + 1] === '"' || line[i + 1] === '\\')) {
      value += line[++i];
    } else if (!inQuote && /\s/.test(ch)) flush();
    else {
      value += ch;
      started = true;
    }
  }
  if (inQuote) throw new Error('unterminated quoted argument');
  flush();
  return tokens;
}
