import { RegistryError } from './errors.js';

/** Single place where services and their blocks are known. Filled once at start-up. */
export class BlockRegistry {
  #services = new Map();
  #blocks = new Map();

  /** @param {import('./service.js').Service} service */
  registerService(service) {
    if (this.#services.has(service.name)) {
      throw new RegistryError('DUPLICATE_SERVICE', `Service already registered: ${service.name}`);
    }
    for (const block of service.blocks) {
      if (this.#blocks.has(block.id)) {
        throw new RegistryError('DUPLICATE_BLOCK', `Block already registered: ${block.id}`);
      }
    }
    this.#services.set(service.name, service);
    for (const block of service.blocks) this.#blocks.set(block.id, block);
  }

  /** @returns {import('./block.js').Block} */
  getBlock(id) {
    const block = this.#blocks.get(id);
    if (!block) throw new RegistryError('BLOCK_NOT_FOUND', `Unknown block: ${id}`);
    return block;
  }

  hasBlock(id) {
    return this.#blocks.has(id);
  }

  getService(name) {
    const service = this.#services.get(name);
    if (!service) throw new RegistryError('SERVICE_NOT_FOUND', `Unknown service: ${name}`);
    return service;
  }

  listServices() {
    return [...this.#services.values()];
  }

  listBlocks() {
    return [...this.#blocks.values()];
  }
}

export const registry = new BlockRegistry();
