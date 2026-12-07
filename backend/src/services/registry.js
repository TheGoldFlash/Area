import { RegistryError } from './errors.js';

export const NODE_KINDS = ['trigger', 'condition', 'reaction'];

/**
 * @typedef {Object} NodeDef
 * @property {string} name              ex: "send_message"
 * @property {'trigger'|'condition'|'reaction'} kind
 * @property {string} [description]
 * @property {object} configSchema      JSON Schema des paramètres
 * @property {object} outputSchema      JSON Schema des clés produites (sert aux key paths)
 * @property {(config: object, ctx: object) => Promise<object>} execute
 *
 * @typedef {Object} ServiceDef
 * @property {string} name              ex: "discord"
 * @property {string} [description]
 * @property {NodeDef[]} nodes
 */

function assertValidService(service) {
  if (!service?.name || typeof service.name !== 'string') {
    throw new RegistryError('INVALID_SERVICE', 'Service sans nom');
  }
  if (!Array.isArray(service.nodes)) {
    throw new RegistryError('INVALID_SERVICE', `${service.name}: nodes manquants`);
  }
  const seen = new Set();
  for (const node of service.nodes) {
    if (!node.name || !NODE_KINDS.includes(node.kind)) {
      throw new RegistryError('INVALID_NODE', `${service.name}: node invalide`);
    }
    if (typeof node.execute !== 'function') {
      throw new RegistryError('INVALID_NODE', `${service.name}.${node.name}: execute manquant`);
    }
    if (seen.has(node.name)) {
      throw new RegistryError('DUPLICATE_NODE', `${service.name}.${node.name} déclaré deux fois`);
    }
    seen.add(node.name);
  }
}

export class ServiceRegistry {
  #services = new Map(); // nom du service -> service
  #nodes = new Map();    // "service.node" -> { service, node }

  register(service) {
    assertValidService(service);
    if (this.#services.has(service.name)) {
      throw new RegistryError('DUPLICATE_SERVICE', `Service déjà enregistré : ${service.name}`);
    }
    this.#services.set(service.name, service);
    for (const node of service.nodes) {
      this.#nodes.set(`${service.name}.${node.name}`, { service, node });
    }
  }

  /** id = "discord.send_message" */
  getNode(id) {
    const entry = this.#nodes.get(id);
    if (!entry) throw new RegistryError('NODE_NOT_FOUND', `Node inconnu : ${id}`);
    return entry.node;
  }

  hasNode(id) {
    return this.#nodes.has(id);
  }

  getService(name) {
    const service = this.#services.get(name);
    if (!service) throw new RegistryError('SERVICE_NOT_FOUND', `Service inconnu : ${name}`);
    return service;
  }

  listServices() {
    return [...this.#services.values()];
  }
}

// Instance partagée par l'application. Les tests créent la leur.
export const registry = new ServiceRegistry();