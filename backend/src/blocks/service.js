import { RegistryError } from './errors.js';

/**
 * A service groups the blocks of one external system (discord, http, ...).
 * @typedef {Object} Service
 * @property {string} name         e.g. "discord". Every block id starts with "<name>.".
 * @property {string} [description]
 * @property {import('./block.js').Block[]} blocks
 */

/** @returns {Service} */
export function defineService({ name, description, blocks }) {
  if (!name || !Array.isArray(blocks)) {
    throw new RegistryError('INVALID_SERVICE', 'A service needs a name and a blocks array');
  }
  const seen = new Set();
  for (const block of blocks) {
    if (!block.id.startsWith(`${name}.`)) {
      throw new RegistryError('INVALID_SERVICE', `${block.id} does not belong to service ${name}`);
    }
    if (seen.has(block.id)) {
      throw new RegistryError('DUPLICATE_BLOCK', `${block.id} declared twice`);
    }
    seen.add(block.id);
  }
  return Object.freeze({ name, description, blocks });
}
