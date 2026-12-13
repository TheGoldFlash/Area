import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { z } from 'zod';
import { BlockRegistry } from '../src/blocks/registry.js';
import { defineService } from '../src/blocks/service.js';
import { Reaction } from '../src/blocks/base/reaction.js';
import { createHttpClient, httpClient } from '../src/http/client.js';
import { executeRun } from '../src/engine/execute-run.js';

class Shout extends Reaction {
  static id = 'dummy.shout';
  static params = z.object({ text: z.string() });
  static publishes = z.object({ shouted: z.string() });

  async call({ text }) {
    return { shouted: text.toUpperCase() };
  }
}

class Slow extends Reaction {
  static id = 'dummy.slow';
  static timeoutMs = 30;
  static publishes = z.object({ ok: z.boolean() });
  honorsSignal = true;

  call(_params, { signal }) {
    return new Promise((resolve, reject) => {
      if (this.honorsSignal) signal.addEventListener('abort', () => reject(signal.reason));
      setTimeout(() => resolve({ ok: true }), 200);
    });
  }
}

const make = (Cls, extra) => Object.assign(new Cls(), extra);

function registryOf(...blocks) {
  const registry = new BlockRegistry();
  registry.registerService(defineService({ name: 'dummy', blocks }));
  return registry;
}

function fakeStore() {
  const store = {
    results: [],
    async createRun(workflowId) {
      return { id: 'run-1', workflowId };
    },
    async saveNodeResult(result) {
      store.results.push(result);
    },
    async finishRun() {},
  };
  return store;
}

async function runNode(registry, node, payload = {}) {
  const store = fakeStore();
  const workflow = {
    id: 'w1',
    definition: { nodes: [{ id: 'trigger', kind: 'trigger', type: 'dummy.trigger' }, node] },
  };
  const outcome = await executeRun(workflow, payload, { store, registry });
  return { outcome, last: store.results.at(-1) };
}

const node = (type, params) => ({ id: 'r', kind: 'reaction', type, params });

test('dummy reaction runs in a workflow, with substituted params', async () => {
  const registry = registryOf(new Shout().toBlock());
  const { outcome, last } = await runNode(
    registry,
    node('dummy.shout', { text: '{{ trigger.msg }} world' }),
    { msg: 'hello' },
  );
  assert.equal(outcome.status, 'succeeded');
  assert.deepEqual(last.input, { text: 'hello world' });
  assert.deepEqual(last.output, { shouted: 'HELLO WORLD' });
});

test('invalid params fail the node, call() is not reached', async () => {
  let called = false;
  const shout = make(Shout, {
    call: async () => {
      called = true;
      return {};
    },
  });
  const { outcome, last } = await runNode(registryOf(shout.toBlock()), node('dummy.shout', {}));
  assert.equal(outcome.status, 'failed');
  assert.match(last.error, /invalid params/);
  assert.equal(called, false);
});

test('timeout: node failed, whether or not call() honors the signal', async () => {
  for (const honorsSignal of [true, false]) {
    const registry = registryOf(make(Slow, { honorsSignal }).toBlock());
    const { outcome } = await runNode(registry, node('dummy.slow', {}));
    assert.equal(outcome.status, 'failed');
    assert.match(outcome.error, /dummy\.slow: timed out after 30 ms/);
  }
});

test('an error thrown by call() fails the node with the block id', async () => {
  const boom = make(Shout, {
    call: async () => {
      throw new Error('API down');
    },
  });
  const { outcome } = await runNode(registryOf(boom.toBlock()), node('dummy.shout', { text: 'a' }));
  assert.equal(outcome.status, 'failed');
  assert.equal(outcome.error, 'dummy.shout: API down');
});

test('output is checked against the published keys', async () => {
  const wrong = make(Shout, { call: async () => ({ other: 1 }) });
  const { outcome } = await runNode(
    registryOf(wrong.toBlock()),
    node('dummy.shout', { text: 'a' }),
  );
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.error, /does not match its published keys/);
});

test('subclass without call(), or with a bad schema, is rejected', async () => {
  class Empty extends Reaction {
    static id = 'dummy.empty';
  }
  await assert.rejects(new Empty().run({ params: {} }), /dummy.empty: call\(\) is not implemented/);
  class Bad extends Reaction {
    static id = 'dummy.bad';
    static params = z.string();
  }
  assert.throws(() => new Bad(), { code: 'INVALID_REACTION' });
});

test('every reaction uses the shared http client by default', () => {
  assert.equal(new Shout().http, httpClient);
});

test('http client: guards can refuse a request, other protocols are refused', async () => {
  const client = createHttpClient({
    guards: [
      async (url) => {
        if (url.hostname === 'blocked.test') throw new Error('host not allowed');
      },
    ],
  });
  await assert.rejects(client.request('http://blocked.test/'), /host not allowed/);
  await assert.rejects(client.request('file:///etc/passwd'), /Unsupported protocol/);
});

test('http client: reaches a server and does not follow redirects', async (t) => {
  const server = http.createServer((req, res) => {
    if (req.url === '/redirect') return res.writeHead(302, { location: '/ok' }).end();
    res.end('pong');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = createHttpClient();

  const ok = await client.request(`${base}/ok`);
  assert.equal(ok.statusCode, 200);
  assert.equal(await ok.body.text(), 'pong');

  const redirect = await client.request(`${base}/redirect`);
  assert.equal(redirect.statusCode, 302);
  await redirect.body.dump();
});
