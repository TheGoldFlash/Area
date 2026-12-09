import { registry } from './registry.js';
import { echoService } from './echo/index.js';

export function registerAllServices(target = registry) {
  target.registerService(echoService);
}
