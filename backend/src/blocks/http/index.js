import { z } from 'zod';
import { Reaction } from '../base/reaction.js';
import { defineService } from '../service.js';

export class HttpRequest extends Reaction {
  static id = 'http.request';
  static description = 'Send an HTTP request and publish the status code and the (truncated) body';
  static params = z.object({
    url: z.url({ protocol: /^https?$/ }),
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
    headers: z.record(z.string(), z.string()).optional(),
    body: z.string().optional(),
  });
  static publishes = z.object({ status: z.number(), body: z.string() });

  async call({ url, method, headers, body }, { signal, http }) {
    const res = await http.request(url, { method, headers, body, signal });
    return { status: res.statusCode, body: await readTruncated(res.body) };
  }
}

async function readTruncated(stream) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    chunks.push(chunk);
    size += chunk.length;
    if (size >= 10000) {
      stream.destroy();
      break;
    }
  }
  return Buffer.concat(chunks).subarray(0, 10000).toString('utf8');
}

export const httpService = defineService({
  name: 'http',
  description: 'Call any HTTP API',
  blocks: [new HttpRequest().toBlock()],
});
