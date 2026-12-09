import { z } from 'zod';
import { RegistryError } from './errors.js';

export const BLOCK_KINDS = ['trigger', 'condition', 'reaction'];
const ID_PATTERN = /^[a-z0-9_]+\.[a-z0-9_]+$/;

export function defineBlock(def) {
  if (!ID_PATTERN.test(def?.id ?? '')) {
    throw new RegistryError('INVALID_BLOCK', `Invalid block id: ${def?.id}`);
  }
  if (!BLOCK_KINDS.includes(def.kind)) {
    throw new RegistryError('INVALID_BLOCK', `${def.id}: invalid kind`);
  }
  if (typeof def.execute !== 'function') {
    throw new RegistryError('INVALID_BLOCK', `${def.id}: execute is missing`);
  }

  const params = def.params ?? z.object({});
  const publishes = def.publishes ?? z.object({});

  return Object.freeze({
    ...def,
    params,
    publishes,
    validate(input) {
      const result = params.safeParse(input);
      if (!result.success) {
        throw new RegistryError('INVALID_PARAMS', `${def.id}: invalid params`, result.error.issues);
      }
      return result.data;
    },
  });
}
