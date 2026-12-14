import { z } from 'zod';
import { defineBlock } from '../block.js';
import { RegistryError } from '../errors.js';
import { httpClient } from '../../http/client.js';

export class Reaction {
  static id;
  static description = '';
  static params = z.object({});
  static publishes = z.object({});
  static timeoutMs = 10000;

  constructor({ http = httpClient } = {}) {
    const { id, publishes, params } = this.constructor;
    for (const [name, schema] of Object.entries({ publishes, params })) {
      if (!(schema instanceof z.ZodObject)) {
        throw new RegistryError('INVALID_REACTION', `${id}: ${name} must be a z.object`);
      }
    }
    this.http = http;
  }

  async call() {
    throw new RegistryError(
      'INVALID_REACTION',
      `${this.constructor.id}: call() is not implemented`,
    );
  }

  async run({ params }) {
    const { id, publishes, timeoutMs } = this.constructor;
    const signal = AbortSignal.timeout(timeoutMs);
    const timeout = () => new Error(`${id}: timed out after ${timeoutMs} ms`);
    const timedOut = new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(timeout()), { once: true });
    });

    let output;
    try {
      output = await Promise.race([this.call(params, { signal, http: this.http }), timedOut]);
    } catch (err) {
      if (signal.aborted) throw timeout();
      throw new Error(`${id}: ${err?.message ?? err}`, { cause: err });
    }

    const result = publishes.safeParse(output);
    if (!result.success) {
      throw new RegistryError(
        'INVALID_OUTPUT',
        `${id}: output does not match its published keys`,
        result.error.issues,
      );
    }
    return result.data;
  }

  toBlock() {
    const { id, description, params, publishes } = this.constructor;
    return defineBlock({
      id,
      kind: 'reaction',
      description,
      params,
      publishes,
      execute: (ctx) => this.run(ctx),
    });
  }
}
