import { registry } from './registry.js';
import { echoService } from './echo/index.js';
import { coreService } from './core/index.js';
import { webhookService } from './webhook/index.js';
import { httpService } from './http/index.js';
import { discordService } from './discord/index.js';

export function registerAllServices(target = registry) {
  target.registerService(coreService);
  target.registerService(echoService);
  target.registerService(webhookService);
  target.registerService(httpService);
  target.registerService(discordService);
}
