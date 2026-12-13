import { defineService } from '../service.js';
import { conditionBlock } from './condition.js';

export const coreService = defineService({
  name: 'core',
  description: 'Built-in blocks',
  blocks: [conditionBlock],
});
