import test from 'node:test';
import assert from 'node:assert/strict';
import { conditionBlock, evaluateCondition as ev } from '../src/blocks/core/condition.js';

test('equals and notEquals compare as text', () => {
  assert.equal(ev('main', 'equals', 'main'), true);
  assert.equal(ev('main', 'equals', 'dev'), false);
  assert.equal(ev(1, 'equals', '1'), true);
  assert.equal(ev('main', 'notEquals', 'dev'), true);
  assert.equal(ev('main', 'notEquals', 'main'), false);
});

test('contains works on text and on arrays', () => {
  assert.equal(ev('hello world', 'contains', 'world'), true);
  assert.equal(ev('hello', 'contains', 'world'), false);
  assert.equal(ev(['bug', 'ui'], 'contains', 'bug'), true);
  assert.equal(ev(['bug'], 'contains', 'ui'), false);
  assert.equal(ev(undefined, 'contains', 'x'), false);
});

test('gt and lt compare as numbers', () => {
  assert.equal(ev(5, 'gt', 3), true);
  assert.equal(ev('10', 'gt', '9'), true); // not lexicographic
  assert.equal(ev(3, 'lt', 5), true);
  assert.equal(ev(5, 'lt', 3), false);
  assert.equal(ev('abc', 'gt', 1), false);
  assert.equal(ev('', 'lt', 1), false); // empty is not 0
});

test('exists is false for missing, null and empty, true otherwise', () => {
  for (const value of [undefined, null, '']) assert.equal(ev(value, 'exists'), false);
  for (const value of ['x', 0, false]) assert.equal(ev(value, 'exists'), true);
});

test('block: id, kind and published result', () => {
  assert.equal(conditionBlock.id, 'core.if');
  assert.equal(conditionBlock.kind, 'condition');
  assert.deepEqual(Object.keys(conditionBlock.publishes.shape), ['result']);
});

test('block: validate rejects an unknown operator', () => {
  assert.throws(() => conditionBlock.validate({ left: 1, operator: 'nope', right: 1 }), {
    code: 'INVALID_PARAMS',
  });
});

test('block: right is required except for exists', () => {
  assert.throws(() => conditionBlock.validate({ left: 1, operator: 'equals' }), {
    code: 'INVALID_PARAMS',
  });
  assert.doesNotThrow(() => conditionBlock.validate({ left: 'a', operator: 'exists' }));
});

test('block: execute publishes the result', async () => {
  const params = conditionBlock.validate({ left: 'main', operator: 'equals', right: 'main' });
  assert.deepEqual(await conditionBlock.execute({ params }), { result: true });
});
