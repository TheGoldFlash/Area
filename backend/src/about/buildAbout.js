import { zodToJsonSchema } from 'zod-to-json-schema';
import { registry as defaultRegistry } from '../blocks/registry.js';

const toSchema = (schema) =>
  zodToJsonSchema(schema, { target: 'jsonSchema7', $refStrategy: 'none' });

function describeBlock(block) {
  return {
    id: block.id,
    kind: block.kind,
    description: block.description ?? '',
    params: toSchema(block.params),
    publishes: toSchema(block.publishes),
  };
}

export function buildAbout(registry = defaultRegistry) {
  return {
    schemaVersion: 1,
    services: registry.listServices().map((service) => ({
      name: service.name,
      description: service.description ?? '',
      actions: service.blocks.filter((b) => b.kind === 'trigger').map(describeBlock),
      reactions: service.blocks.filter((b) => b.kind === 'reaction').map(describeBlock),
      conditions: service.blocks.filter((b) => b.kind === 'condition').map(describeBlock),
    })),
  };
}
