import { Agent, request } from 'undici';
import { allowedHostsGuard } from './allowed-hosts.js';

export function createHttpClient({ guards = [], dispatcher = new Agent() } = {}) {
  return {
    async request(url, options = {}) {
      const target = new URL(url);
      if (target.protocol !== 'http:' && target.protocol !== 'https:') {
        throw new Error(`Unsupported protocol: ${target.protocol}`);
      }
      for (const guard of guards) {
        await guard(target);
      }
      return request(target, { ...options, dispatcher });
    },
  };
}
export const httpClient = createHttpClient({ guards: [allowedHostsGuard()] });
