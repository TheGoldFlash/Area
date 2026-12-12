const TEMPLATE = /\{\{([\s\S]*?)\}\}/g;
const REFERENCE = /^\s*([A-Za-z0-9_-]+)\.([A-Za-z0-9_]+)\s*$/;

export function parseReferences(text) {
  const references = [];
  for (const match of text.matchAll(TEMPLATE)) {
    const parts = REFERENCE.exec(match[1]);
    references.push({
      raw: match[0],
      index: match.index,
      valid: parts !== null,
      node: parts?.[1] ?? null,
      key: parts?.[2] ?? null,
    });
  }
  return references;
}

export function* walkStrings(value, path = 'params') {
  if (typeof value === 'string') {
    yield [path, value];
  } else if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) yield* walkStrings(item, `${path}[${i}]`);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) yield* walkStrings(item, `${path}.${key}`);
  }
}
