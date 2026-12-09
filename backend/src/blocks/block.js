import { z } from 'zod';
import { RegistryError } from './errors.js';

export const BLOCK_KINDS = ['trigger', 'condition', 'reaction'];
const ID_PATTERN = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/**
 * Context given to a block by the engine when it runs.
 * @typedef {Object} BlockContext
 * @property {object} params  Params already validated by block.validate().
 *                            The engine may add other fields (run info, previous outputs).
 */

/**
 * Common contract of every block (trigger, condition, reaction).
 * Engine, validator and clients only know this shape, never a specific service.
 *
 * @typedef {Object} Block
 * @property {string} id         "<service>.<name>", e.g. "discord.send_message". Unique.
 * @property {'trigger'|'condition'|'reaction'} kind
 * @property {string} [description]
 * @property {import('zod').ZodObject} params    Declares the params the block accepts.
 * @property {import('zod').ZodObject} publishes Declares the keys the block exposes to
 *                                               later blocks (used by key path validation).
 * @property {(params: unknown) => object} validate
 *           Returns the parsed params, or throws RegistryError('INVALID_PARAMS')
 *           whose `details` are the zod issues.
 * @property {(ctx: BlockContext) => Promise<object>} execute
 *           Runs the block. Resolves with an object matching `publishes`.
 */

/**
 * Builds a Block from a definition and adds validate().
 * @param {Object} def  id, kind, description?, params?, publishes?, execute
 * @returns {Block}
 */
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
