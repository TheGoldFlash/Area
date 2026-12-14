import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { BlockRegistry } from '../src/blocks/registry.js';
import { registerAllServices } from '../src/blocks/index.js';
import { MAX_BODY_BYTES } from '../src/blocks/http/index.js';
import { allowedHostsGuard } from '../src/http/allowed-hosts.js';
import { validateKeyPaths } from '../src/workflows/key-paths.js';
import { executeRun } from '../src/engine/execute-run.js';

const registry = new BlockRegistry();
registerAllServices(registry);

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (req.url === '/missing') return res.writeHead(404).end('nope');
  if (req.url === '/big') return res.end('x'.repeat(MAX_BODY_BYTES * 3));
  res.setHeader('content-type', 'application/json');
  res.end(
    JSON.stringify({
      method: req.method,
      token: req.headers['x-token'],
      body: Buffer.concat(chunks).toString(),
    }),
  );
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
test.after(() => server.close());
const base = `http://127.0.0.1:${server.address().port}`;

async function call(params, { allowed = '127.0.0.1', payload = {} } = {}) {
  process.env.HTTP_ALLOWED_HOSTS = allowed;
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
        { id: 'call', kind: 'reaction', type: 'http.request', params },
      ],
    },
  };
  const outcome = await executeRun(workflow, payload, { store, registry });
  return { outcome, last: results.at(-1) };
}

test('GET: publishes status and body, method defaults to GET', async () => {
  const { outcome, last } = await call({ url: `${base}/hello` });
  assert.equal(outcome.status, 'succeeded');
  assert.equal(last.output.status, 200);
  assert.equal(JSON.parse(last.output.body).method, 'GET');
});

test('POST with headers and body', async () => {
  const { last } = await call({
    url: `${base}/`,
    method: 'POST',
    headers: { 'x-token': 'abc' },
    body: '{"a":1}',
  });
  assert.deepEqual(JSON.parse(last.output.body), { method: 'POST', token: 'abc', body: '{"a":1}' });
});

test('url, headers and body support key paths', async () => {
  const { outcome, last } = await call(
    {
      url: `${base}/{{ trigger.path }}`,
      method: 'PUT',
      headers: { 'x-token': '{{ trigger.token }}' },
      body: 'ref={{ trigger.ref }}',
    },
    { payload: { path: 'x', token: 'secret', ref: 'refs/heads/main' } },
  );
  assert.equal(outcome.status, 'succeeded');
  assert.equal(last.input.url, `${base}/x`);
  assert.deepEqual(JSON.parse(last.output.body), {
    method: 'PUT',
    token: 'secret',
    body: 'ref=refs/heads/main',
  });
});

test('{{ call.status }} and {{ call.body }} pass save-time validation', () => {
  const nodes = [
    { id: 'call', kind: 'reaction', type: 'http.request', params: {} },
    { id: 'after', kind: 'reaction', type: 'echo.say', params: { text: '{{ call.status }}' } },
  ];
  assert.deepEqual(validateKeyPaths(nodes, registry), []);
});

test('an HTTP error status is published, not a failure', async () => {
  const { outcome, last } = await call({ url: `${base}/missing` });
  assert.equal(outcome.status, 'succeeded');
  assert.deepEqual(last.output, { status: 404, body: 'nope' });
});

test('the body is truncated', async () => {
  const { last } = await call({ url: `${base}/big` });
  assert.equal(last.output.body.length, MAX_BODY_BYTES);
});

test('a host that is not in HTTP_ALLOWED_HOSTS fails the node with a clear message', async () => {
  for (const allowed of ['example.com', '', ' , ']) {
    const { outcome } = await call({ url: `${base}/` }, { allowed });
    assert.equal(outcome.status, 'failed');
    assert.match(outcome.error, /http\.request: Host "127\.0\.0\.1:\d+" is not allowed/);
    assert.match(outcome.error, /HTTP_ALLOWED_HOSTS/);
  }
});

test('allowed hosts: list, case, spaces, host:port', async () => {
  const guard = allowedHostsGuard({ HTTP_ALLOWED_HOSTS: ' A.test , b.test:8443 ' });
  await guard(new URL('http://a.test/x'));
  await guard(new URL('https://b.test:8443/x'));
  await assert.rejects(guard(new URL('https://b.test/x')), /not allowed/);
  await assert.rejects(guard(new URL('http://evil.test/')), /not allowed/);
});

test('a network error fails the node', async () => {
  const { outcome } = await call({ url: 'http://127.0.0.1:1/' });
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.error, /^http\.request: /);
});

test('invalid params fail the node: bad url, protocol, method, headers', async () => {
  for (const params of [
    { url: 'not a url' },
    { url: 'file:///etc/passwd' },
    { url: `${base}/`, method: 'TRACE' },
    { url: `${base}/`, headers: { a: 1 } },
  ]) {
    const { outcome } = await call(params);
    assert.equal(outcome.status, 'failed', JSON.stringify(params));
    assert.match(outcome.error, /invalid params/);
  }
});
