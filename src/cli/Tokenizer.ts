export class Tokenizer {
  static split(line: string): string[] {
    if (line.trimStart().startsWith("#")) return [];
    const args: string[] = [];
    let token = "", quoted = false, started = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        quoted = !quoted;
        started = true;
      } else if (quoted && ch === "\\" && ['"', "\\"].includes(line[i + 1] ?? "")) {
        token += line[++i];
      } else if (!quoted && /\s/u.test(ch)) {
        if (started) args.push(token);
        token = "";
        started = false;
      } else {
        token += ch;
        started = true;
      }
    }
    if (quoted) throw new Error("unterminated double quote");
    if (started) args.push(token);
    return args;
  }
}
