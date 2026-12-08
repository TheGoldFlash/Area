import test from 'node:test';
import assert from 'node:assert/strict';
import { ServiceRegistry } from '../src/services/registry.js';
import { echoService } from '../src/services/echo/index.js';
import { toHttpError } from '../src/services/http.js';
import { RegistryError } from '../src/services/errors.js';
import { HttpError } from '../src/errors.js';

test('enregistre un service et retrouve son node', async () => {
  const r = new ServiceRegistry();
  r.register(echoService);
  const node = r.getNode('echo.say');
  assert.deepEqual(await node.execute({ text: 'hi' }, {}), { echoed: 'hi' });
});

test('refuse un service en double', () => {
  const r = new ServiceRegistry();
  r.register(echoService);
  assert.throws(() => r.register(echoService), { code: 'DUPLICATE_SERVICE' });
});

test('node inconnu', () => {
  const r = new ServiceRegistry();
  assert.throws(() => r.getNode('nope.nothing'), { code: 'NODE_NOT_FOUND' });
});

test('refuse un node avec un kind invalide', () => {
  const r = new ServiceRegistry();
  const bad = { name: 'x', nodes: [{ name: 'n', kind: 'wat', execute() {} }] };
  assert.throws(() => r.register(bad), { code: 'INVALID_NODE' });
});
test('node introuvable devient un 404', () => {
  const err = toHttpError(new RegistryError('NODE_NOT_FOUND', 'Node inconnu : x'));
  assert.ok(err instanceof HttpError);
  assert.equal(err.status, 404);
  assert.equal(err.code, 'not_found');
});

test('les autres erreurs ne sont pas modifiées', () => {
  const original = new RegistryError('INVALID_NODE', 'bug');
  assert.equal(toHttpError(original), original);
});
