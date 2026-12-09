import { z } from 'zod';
import { defineBlock } from '../block.js';
import { defineService } from '../service.js';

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
  blocks: [say],
});
