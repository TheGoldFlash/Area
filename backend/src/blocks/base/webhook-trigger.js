import { RegistryError, WebhookError } from '../errors.js';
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

  async handle({ workflow, req, store, invoke }) {
    const ctx = { params: this.paramsOf(workflow), workflow };
    if (!(await this.verify(req, ctx))) {
      throw new WebhookError('UNVERIFIED', 401, 'Webhook verification failed');
    }

    let item;
    try {
      item = await this.parse(req, ctx);
    } catch (err) {
      throw new WebhookError('BAD_REQUEST', 400, `Cannot parse webhook: ${err.message}`);
    }
    try {
      const outcome = await this.emit(workflow, item, { store, invoke });
      return { status: outcome === 'fired' ? 'accepted' : 'duplicate' };
    } catch (err) {
      if (err?.code === 'INVALID_PAYLOAD') {
        throw new WebhookError('BAD_REQUEST', 400, err.message);
      }
      throw err;
    }
  }
}
