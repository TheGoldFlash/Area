import { RegistryError } from '../errors.js';
import { TriggerBase } from './trigger-base.js';

export class PollingTrigger extends TriggerBase {
  static mode = 'polling';
  static emitInitial = false;

  async fetch() {
    throw new RegistryError(
      'INVALID_TRIGGER',
      `${this.constructor.id}: fetch() is not implemented`,
    );
  }

  async poll({ workflow, store, invoke }) {
    const stored = await store.getCursor(workflow.id);
    const firstPoll = stored === null;
    const items = await this.fetch(stored || null, { params: this.paramsOf(workflow), workflow });
    const result = { fired: 0, duplicates: 0, baseline: 0, errors: [] };

    for (const item of items) {
      try {
        if (firstPoll && !this.constructor.emitInitial) {
          this.payloadOf(item);
          await store.claim(workflow.id, String(item.id));
          result.baseline += 1;
        } else {
          const outcome = await this.emit(workflow, item, { store, invoke });
          result[outcome === 'fired' ? 'fired' : 'duplicates'] += 1;
        }
      } catch (err) {
        if (err?.code !== 'INVALID_PAYLOAD') {
          throw err;
        }
        result.errors.push({ id: item?.id, error: err });
      }
    }
    const last = items.at(-1);
    await store.setCursor(workflow.id, last ? String(last.cursor ?? last.id) : (stored ?? ''));
    return result;
  }
}
