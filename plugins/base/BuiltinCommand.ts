import { Command, Session } from "../../src/api";

export class BuiltinCommand implements Command {
  readonly name: string;
  constructor(readonly syntax: string, readonly min: number, readonly max: number, readonly run: (s: Session, args: string[]) => string) {
    this.name = syntax.split(" ")[0]!;
  }
}
