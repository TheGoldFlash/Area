import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockRegistry } from '../src/blocks/registry.js';
import { registerAllServices } from '../src/blocks/index.js';
import { defineService } from '../src/blocks/service.js';
import { DiscordSendMessage } from '../src/blocks/discord/index.js';
import { validateKeyPaths } from '../src/workflows/key-paths.js';
import { executeRun } from '../src/engine/execute-run.js';

const URL_OK = 'https://discord.com/api/webhooks/123456789/abc-DEF_123';

function fakeHttp(answer = { statusCode: 200, text: '{"id":"987654321"}' }) {
  const calls = [];
  return {
    calls,
    async request(url, options) {
      calls.push({ url, ...options });
      return { statusCode: answer.statusCode, body: { text: async () => answer.text } };
    },
  };
}

async function send(params, { http = fakeHttp(), payload = {} } = {}) {
  const registry = new BlockRegistry();
  registry.registerService(
    defineService({ name: 'discord', blocks: [new DiscordSendMessage({ http }).toBlock()] }),
  );
  const results = [];
  const store = {
    createRun: async () => ({ id: 'run-1' }),
    saveNodeResult: async (r) => results.push(r),
    finishRun: async () => {},
  };
  const workflow = {
    id: 'w1',
    definition: {
      nodes: [
        { id: 'trigger', kind: 'trigger', type: 'webhook.received', params: {} },
        { id: 'say', kind: 'reaction', type: 'discord.send_message', params },
      ],
    },
  };
  const outcome = await executeRun(workflow, payload, { store, registry });
  return { outcome, last: results.at(-1), http };
}

test('sends { content } to the webhook URL and publishes the message id', async () => {
  const { outcome, last, http } = await send({ webhookUrl: URL_OK, content: 'hello' });
  assert.equal(outcome.status, 'succeeded');
  assert.deepEqual(last.output, { messageId: '987654321' });
  const [call] = http.calls;
  assert.equal(call.url, `${URL_OK}?wait=true`);
  assert.equal(call.method, 'POST');
  assert.equal(JSON.parse(call.body).content, 'hello');
});

test('the message text supports key paths', async () => {
  const { outcome, http } = await send(
    { webhookUrl: URL_OK, content: 'Push on {{ trigger.ref }} by {{ trigger.sender }}' },
    { payload: { ref: 'refs/heads/main', sender: 'ChifuyuOnWish' } },
  );
  assert.equal(outcome.status, 'succeeded');
  assert.equal(JSON.parse(http.calls[0].body).content, 'Push on refs/heads/main by ChifuyuOnWish');
});

test('mentions are disabled, so external text cannot ping @everyone', async () => {
  const { http } = await send({ webhookUrl: URL_OK, content: '@everyone hi' });
  assert.deepEqual(JSON.parse(http.calls[0].body).allowed_mentions, { parse: [] });
});

test('only Discord webhook URLs are accepted, nothing is sent otherwise', async () => {
  const bad = [
    'http://discord.com/api/webhooks/1/a',
    'https://discord.com.evil.test/api/webhooks/1/a',
    'https://discord.com@evil.test/api/webhooks/1/a',
    'https://evil.test/api/webhooks/1/a',
    'https://discord.com/api/webhooks/1/a?x=1',
    'https://discord.com/api/webhooks/abc/a',
    'http://169.254.169.254/latest/meta-data/',
    'not a url',
  ];
  for (const webhookUrl of bad) {
    const { outcome, http } = await send({ webhookUrl, content: 'hi' });
    assert.equal(outcome.status, 'failed', webhookUrl);
    assert.match(outcome.error, /invalid params/);
    assert.equal(http.calls.length, 0);
  }
});

test('empty or too long content fails the node', async () => {
  for (const content of ['', 'x'.repeat(2001)]) {
    const { outcome } = await send({ webhookUrl: URL_OK, content });
    assert.equal(outcome.status, 'failed');
    assert.match(outcome.error, /content/);
  }
});

test('a Discord error fails the node, without the webhook URL in the message', async () => {
  const http = fakeHttp({ statusCode: 404, text: '{"message":"Unknown Webhook","code":10015}' });
  const { outcome } = await send({ webhookUrl: URL_OK, content: 'hi' }, { http });
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.error, /^discord\.send_message: Discord answered 404: .*Unknown Webhook/);
  assert.ok(!outcome.error.includes('abc-DEF_123'));
});

test('an answer without a message id fails the node', async () => {
  for (const text of ['not json', '{}']) {
    const http = fakeHttp({ statusCode: 200, text });
    const { outcome } = await send({ webhookUrl: URL_OK, content: 'hi' }, { http });
    assert.equal(outcome.status, 'failed', text);
  }
});

test('with the shared client, discord.com must be in HTTP_ALLOWED_HOSTS', async () => {
  process.env.HTTP_ALLOWED_HOSTS = 'example.com';
  const { outcome } = await send(
    { webhookUrl: URL_OK, content: 'hi' },
    { http: new DiscordSendMessage().http },
  );
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.error, /Host "discord\.com" is not allowed/);
});

test('registered, and {{ say.messageId }} passes save-time validation', () => {
  const registry = new BlockRegistry();
  registerAllServices(registry);
  assert.equal(registry.getBlock('discord.send_message').kind, 'reaction');
  const nodes = [
    { id: 'say', kind: 'reaction', type: 'discord.send_message', params: {} },
    { id: 'after', kind: 'reaction', type: 'echo.say', params: { text: '{{ say.messageId }}' } },
  ];
  assert.deepEqual(validateKeyPaths(nodes, registry), []);
});
