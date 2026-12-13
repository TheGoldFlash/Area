import { z } from 'zod';
import { defineBlock } from '../block.js';
import { defineService } from '../service.js';

// Test trigger: no params, fires only when started by hand (tests, engine dev)
const manual = defineBlock({
  id: 'echo.manual',
  kind: 'trigger',
  params: z.object({}),
  publishes: z.object({ triggeredAt: z.string() }),
  async execute() {
    return [];
  },
});

const tick = defineBlock({
  id: 'echo.tick',
  kind: 'trigger',
  params: z.object({ fixedKey: z.string().optional() }),
  publishes: z.object({ tickAt: z.string() }),
  async execute({ params }) {
    const tickAt = new Date().toISOString();
    return [{ key: params.fixedKey ?? tickAt, data: { tickAt } }];
  },
});

const say = defineBlock({
  id: 'echo.say',
  kind: 'reaction',
  params: z.object({ text: z.string() }),
  publishes: z.object({ echoed: z.string() }),
  async execute({ params }) {
    return { echoed: params.text };
  },
});

export const echoService = defineService({
  name: 'echo',
  description: 'Test service',
  blocks: [manual, tick, say],
});
