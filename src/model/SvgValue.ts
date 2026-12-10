export class SvgValue {
  static number(value: string): number {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
      throw new Error("invalid number: " + value);
    }
    return Number(value);
  }

  static positive(value: number, message: string): number {
    if (!(value > 0 && Number.isFinite(value))) throw new Error(message);
    return value;
  }

  static xml(value: string): string {
    if (/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u.test(value)) {
      throw new Error("invalid XML character");
    }
    return value;
  }
}
