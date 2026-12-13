import { parseReferences } from '../workflows/references.js';

export class MissingValueError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MissingValueError';
    this.code = 'MISSING_VALUE';
  }
}

export function substitute(params, outputs) {
  return substituteValue(params, outputs, 'params');
}

function substituteValue(value, outputs, path) {
  if (typeof value === 'string') return substituteString(value, outputs, path);
  if (Array.isArray(value)) {
    return value.map((item, i) => substituteValue(item, outputs, `${path}[${i}]`));
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        substituteValue(item, outputs, `${path}.${key}`),
      ]),
    );
  }
  return value;
}

function substituteString(text, outputs, path) {
  let result = '';
  let cursor = 0;
  for (const ref of parseReferences(text)) {
    if (!ref.valid) continue; // left as is
    result += text.slice(cursor, ref.index) + toText(lookup(ref, outputs, path));
    cursor = ref.index + ref.raw.length;
  }
  return result + text.slice(cursor);
}

function lookup(ref, outputs, path) {
  const published = Object.hasOwn(outputs, ref.node) ? outputs[ref.node] : undefined;
  const value =
    published !== null && typeof published === 'object' && Object.hasOwn(published, ref.key)
      ? published[ref.key]
      : undefined;

  if (value === undefined || value === null) {
    throw new MissingValueError(
      `${path}: ${ref.raw} has no value ("${ref.node}" did not publish "${ref.key}")`,
    );
  }
  return value;
}

const toText = (value) => (typeof value === 'object' ? JSON.stringify(value) : String(value));
