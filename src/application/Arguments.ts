import { Values } from '../domain/Values.js';
export class Arguments {
  static number(value: string): number { return Values.number(value); }
  static count(args: readonly string[], min: number, max: number, syntax: string): void {
    if (args.length < min || args.length > max) throw new Error(`usage: ${syntax}`);
  }
}
