/** Parse finite SVG geometry without accepting partial numeric strings. */
export function parseNumber(value: string | number, name = 'number'): number {
  if (typeof value === 'string' && !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    throw new Error(`invalid ${name}: ${value}`);
  const result = Number(value);
  if (!Number.isFinite(result)) throw new Error(`invalid ${name}: ${value}`);
  return result;
}
/** Validate a strictly positive canvas dimension or scale factor. */
export function positiveNumber(value: string | number, name: string): number {
  const result = parseNumber(value, name);
  if (result <= 0) throw new Error(`${name} must be positive`);
  return result;
}
/** Validate the editor's nonempty, whitespace-free IDs. */
export function validateId(value: string): string {
  if (!value || /\s/.test(value)) throw new Error(`invalid id: ${value}`);
  return value;
}
