import { randomBytes } from 'node:crypto';

export function generateWebhookToken() {
  return randomBytes(24).toString('base64url');
}
