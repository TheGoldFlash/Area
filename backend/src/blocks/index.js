import { registry } from './registry.js';
import { echoService } from './echo/index.js';
import { coreService } from './core/index.js';
import { webhookService } from './webhook/index.js';
import { httpService } from './http/index.js';

export function registerAllServices(target = registry) {
  target.registerService(coreService);
  target.registerService(echoService);
  target.registerService(webhookService);
  target.registerService(httpService);
}
