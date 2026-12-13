import { registry } from './registry.js';
import { echoService } from './echo/index.js';
import { coreService } from './core/index.js';

export function registerAllServices(target = registry) {
  target.registerService(coreService);
  target.registerService(echoService);
}

export function registerAllServices(target = registry) {
  target.registerService(echoService);
}
