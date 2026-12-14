import { z } from 'zod';
import { Reaction } from '../base/reaction.js';
import { defineService } from '../service.js';

const WEBHOOK_URL = /^https:\/\/discord\.com\/api(?:\/v\d+)?\/webhooks\/\d+\/[\w-]+$/;

export class DiscordSendMessage extends Reaction {
  static id = 'discord.send_message';
  static description = 'Send a message to a Discord channel through its webhook URL';
  static params = z.object({
    webhookUrl: z.string().regex(WEBHOOK_URL, 'must be a Discord webhook URL'),
    content: z.string().min(1).max(2000),
  });
  static publishes = z.object({ messageId: z.string() });

  async call({ webhookUrl, content }, { signal, http }) {
    const res = await http.request(`${webhookUrl}?wait=true`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal,
    });
    const text = await res.body.text();
    if (res.statusCode >= 400) {
      throw new Error(`Discord answered ${res.statusCode}: ${text.slice(0, 200)}`);
    }
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      throw new Error('Discord answer is not JSON');
    }
    return { messageId: message.id };
  }
}

export const discordService = defineService({
  name: 'discord',
  description: 'Discord',
  blocks: [new DiscordSendMessage().toBlock()],
});
