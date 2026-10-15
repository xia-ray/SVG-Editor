export class Values {
  static number(value: string | number, name = 'number'): number {
    if (typeof value === 'string' && !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) throw new Error(`invalid ${name}: ${value}`);
    const result = Number(value);
    if (!Number.isFinite(result)) throw new Error(`invalid ${name}: ${value}`);
    return result;
  }
  static positive(value: string | number, name: string): number {
    const result = this.number(value, name);
    if (result <= 0) throw new Error(`${name} must be positive`);
    return result;
  }
  static id(value: string): string {
    if (!value || /\s/.test(value)) throw new Error(`invalid id: ${value}`);
    return value;
  }
}
