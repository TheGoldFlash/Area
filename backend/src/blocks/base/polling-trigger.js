import { RegistryError } from '../errors.js';
import { lazyHookState } from './hook-state.js';
import { TriggerBase } from './trigger-base.js';

export class PollingTrigger extends TriggerBase {
  static mode = 'polling';

  constructor({ state = lazyHookState(), logger = console } = {}) {
    super();
    this.state = state;
    this.logger = logger;
  }

  async fetch() {
    throw new RegistryError(
      'INVALID_TRIGGER',
      `${this.constructor.id}: fetch() is not implemented`,
    );
  }

  async collect({ params, workflow }) {
    const since = await this.state.getCursor(workflow.id);
    const items = await this.fetch(since, { params, workflow });

    const events = [];
    for (const item of items) {
      try {
        events.push(this.eventOf(item));
      } catch (err) {
        if (err?.code !== 'INVALID_PAYLOAD') {
          throw err;
        }
        this.logger.warn(`[trigger] workflow ${workflow.id}: ${err.message}, skipped`);
      }
    }

    const seen = await this.state.seenKeys(
      workflow.id,
      events.map((event) => event.key),
    );

    const last = items.findLast((item) => (item?.cursor ?? item?.id) != null);
    if (last) await this.state.setCursor(workflow.id, String(last.cursor ?? last.id));
    return events.filter((event) => !seen.has(event.key));
  }
}
