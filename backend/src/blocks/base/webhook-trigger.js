import { RegistryError } from '../errors.js';
import { TriggerBase } from './trigger-base.js';

export class WebhookTrigger extends TriggerBase {
  static mode = 'webhook';

  verify() {
    throw new RegistryError(
      'INVALID_TRIGGER',
      `${this.constructor.id}: verify() is not implemented`,
    );
  }

  parse() {
    throw new RegistryError(
      'INVALID_TRIGGER',
      `${this.constructor.id}: parse() is not implemented`,
    );
  }

  async handle({ workflow, req }) {
    const ctx = { params: this.paramsOf(workflow), workflow };
    if (!(await this.verify(req, ctx))) {
      throw new RegistryError('UNVERIFIED', 'Webhook verification failed');
    }

    let item;
    try {
      item = await this.parse(req, ctx);
    } catch (err) {
      throw new RegistryError('INVALID_PAYLOAD', `Cannot parse webhook: ${err.message}`);
    }
    return this.eventOf(item);
  }
}
