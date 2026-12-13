import { z } from 'zod';
import { defineBlock } from '../block.js';
import { RegistryError } from '../errors.js';

export class TriggerBase {
  static id;
  static description = '';
  static params = z.object({});
  static publishes = z.object({});
  static mode;

  constructor() {
    const { id, publishes, params } = this.constructor;
    for (const [name, schema] of Object.entries({ publishes, params })) {
      if (!(schema instanceof z.ZodObject)) {
        throw new RegistryError('INVALID_TRIGGER', `${id}: ${name} must be a z.object`);
      }
    }
  }

  paramsOf(workflow) {
    const node = workflow.definition?.nodes?.find((n) => n.kind === 'trigger');
    return this.constructor.params.parse(node?.params ?? {});
  }

  eventOf(item) {
    const { id, publishes } = this.constructor;
    if (item?.id === undefined || item.id === null || String(item.id) === '') {
      throw new RegistryError('INVALID_PAYLOAD', `${id}: item without a stable id`);
    }
    const result = publishes.safeParse(item);
    if (!result.success) {
      throw new RegistryError(
        'INVALID_PAYLOAD',
        `${id}: item ${item.id} does not match its published keys`,
        result.error.issues,
      );
    }
    return { key: String(item.id), data: result.data };
  }

  async collect() {
    return [];
  }

  toBlock() {
    const { id, description, params, publishes, mode } = this.constructor;
    return defineBlock({
      id,
      kind: 'trigger',
      description,
      params,
      publishes,
      trigger: { mode, instance: this },
      execute: (ctx) => this.collect(ctx),
    });
  }
}
