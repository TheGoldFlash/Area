import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockRegistry } from '../src/blocks/registry.js';
import { defineBlock } from '../src/blocks/block.js';
import { defineService } from '../src/blocks/service.js';
import { echoService } from '../src/blocks/echo/index.js';
import { toHttpError } from '../src/blocks/http.js';

test('registers a service and finds its block', async () => {
  const r = new BlockRegistry();
  r.registerService(echoService);
  const block = r.getBlock('echo.say');
  const params = block.validate({ text: 'hi' });
  assert.deepEqual(await block.execute({ params }), { echoed: 'hi' });
});

test('rejects duplicate services', () => {
  const r = new BlockRegistry();
  r.registerService(echoService);
  assert.throws(() => r.registerService(echoService), { code: 'DUPLICATE_SERVICE' });
});

test('unknown block', () => {
  assert.throws(() => new BlockRegistry().getBlock('a.b'), { code: 'BLOCK_NOT_FOUND' });
});

test('validation errors preserve zod issues in the HTTP error', () => {
  const block = echoService.blocks.find(({ id }) => id === 'echo.say');
  assert.throws(
    () => block.validate({ text: 1 }),
    (error) => {
      assert.equal(error.code, 'INVALID_PARAMS');
      const httpError = toHttpError(error);
      assert.equal(httpError.status, 400);
      assert.ok(Array.isArray(httpError.details));
      assert.ok(httpError.details.length > 0);
      return true;
    },
  );
});

test('defineBlock rejects a bad id or kind', () => {
  const ok = { kind: 'reaction', execute() {} };
  assert.throws(() => defineBlock({ ...ok, id: 'nodot' }), { code: 'INVALID_BLOCK' });
  assert.throws(() => defineBlock({ ...ok, id: 'a.b', kind: 'wat' }), { code: 'INVALID_BLOCK' });
});

test('defineService rejects a block from another service', () => {
  const b = defineBlock({ id: 'other.x', kind: 'reaction', execute() {} });
  assert.throws(() => defineService({ name: 'echo', blocks: [b] }), { code: 'INVALID_SERVICE' });
});
