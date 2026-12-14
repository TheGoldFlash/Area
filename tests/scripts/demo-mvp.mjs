#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const API_URL = (process.env.API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const EMAIL = process.env.DEMO_EMAIL ?? 'demo@area.local';
const PASSWORD = process.env.DEMO_PASSWORD ?? 'demo-password-123';
const { DISCORD_WEBHOOK_URL, TEST_ENDPOINT_URL } = process.env;

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

if (!DISCORD_WEBHOOK_URL || !TEST_ENDPOINT_URL) {
  fail('set DISCORD_WEBHOOK_URL and TEST_ENDPOINT_URL (its host must be in HTTP_ALLOWED_HOSTS)');
}

async function call(method, path, { token, body, headers } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body && { 'content-type': 'application/json' }),
      ...(token && { authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON
  }
  return { status: res.status, json, text };
}

const register = await call('POST', '/auth/register', {
  body: { username: 'demo', email: EMAIL, password: PASSWORD },
});
if (register.status === 201) console.log(`Account created: ${EMAIL}`);
else if (register.status !== 409) fail(`register failed (${register.status}): ${register.text}`);

const login = await call('POST', '/auth/login', { body: { email: EMAIL, password: PASSWORD } });
if (login.status !== 200) fail(`login failed (${login.status}): ${login.text}`);
const token = login.json.token;

const template = readFileSync(new URL('../../docs/demo-mvp-workflow.json', import.meta.url), 'utf8')
  .replace('__DISCORD_WEBHOOK_URL__', DISCORD_WEBHOOK_URL)
  .replace('__TEST_ENDPOINT_URL__', TEST_ENDPOINT_URL);

const created = await call('POST', '/workflows', {
  token,
  body: { ...JSON.parse(template), enabled: true },
});
if (created.status !== 201) fail(`workflow rejected (${created.status}): ${created.text}`);

const hookUrl = `${API_URL}/hooks/${created.json.webhook_token}`;
console.log(`Workflow created and enabled: ${created.json.id}`);
console.log(`Webhook URL (secret, give it to GitHub): ${hookUrl}`);

if (process.argv.includes('--fire')) {
  const push = async (ref, delivery) => {
    const res = await call('POST', `/hooks/${created.json.webhook_token}`, {
      headers: { 'x-github-event': 'push', 'x-github-delivery': delivery },
      body: {
        ref,
        repository: { full_name: 'TheGoldFlash/Area' },
        sender: { login: 'demo-user' },
      },
    });
    console.log(`push ${ref} -> HTTP ${res.status} ${res.text}`);
  };
  const stamp = Date.now();
  await push('refs/heads/main', `demo-main-${stamp}`);
  await push('refs/heads/feat/demo', `demo-feature-${stamp}`);
}
