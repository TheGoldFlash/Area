import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { defineService } from '../service.js';
import { WebhookTrigger } from '../base/webhook-trigger.js';

const str = (value) => (typeof value === 'string' ? value : '');

function headerOf(req, name) {
  const value = req.headers?.[name];
  return str(Array.isArray(value) ? value[0] : value);
}

function parseJson(text) {
  try {
    const value = JSON.parse(text);
    return value !== null && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

export class WebhookReceived extends WebhookTrigger {
  static id = 'webhook.received';
  static description = 'Fires when a POST request reaches the secret URL of this workflow';
  static publishes = z.object({
    event: z.string(),
    ref: z.string(),
    repository: z.string(),
    sender: z.string(),
    body: z.string(),
  });

  verify() {
    return true;
  }

  parse(req) {
    const body = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : str(req.body);
    const payload = parseJson(body);
    const delivery = headerOf(req, 'x-github-delivery');
    return {
      id: delivery || randomUUID(),
      event: headerOf(req, 'x-github-event'),
      ref: str(payload.ref),
      repository: str(payload.repository?.full_name),
      sender: str(payload.sender?.login),
      body,
    };
  }
}

export const webhookService = defineService({
  name: 'webhook',
  description: 'Incoming webhook',
  blocks: [new WebhookReceived().toBlock()],
});
