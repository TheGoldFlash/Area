import test from 'node:test';
import assert from 'node:assert/strict';
import { BlockRegistry } from '../src/blocks/registry.js';
import { defineBlock } from '../src/blocks/block.js';
import { defineService } from '../src/blocks/service.js';
import { validateWorkflow } from '../src/workflows/validateWorkflow.js';

const block = (id, kind) => defineBlock({ id, kind, execute: async () => ({}) });
const reg = new BlockRegistry();
reg.registerService(
  defineService({
    name: 't',
    blocks: [block('t.start', 'trigger'), block('t.if', 'condition'), block('t.act', 'reaction')],
  }),
);

const node = (id, kind, type, extra) => ({ id, kind, type, params: {}, ...extra });
const T = node('n1', 'trigger', 't.start');
const C = node('c1', 'condition', 't.if');
const R = (id, extra) => node(id, 'reaction', 't.act', extra);
const codes = (...nodes) => validateWorkflow({ nodes }, reg).map((e) => e.code);

test('valid: trigger and a single reaction', () => assert.deepEqual(codes(T, R('a')), []));

test('valid: any number of reactions, no condition', () => {
  assert.deepEqual(codes(T, R('a'), R('b'), R('c'), R('d'), R('e')), []);
});

test('valid: condition with two branches', () => {
  assert.deepEqual(codes(T, C, R('a', { branch: 'true' }), R('b', { branch: 'false' })), []);
});

test('valid: condition with several reactions per branch', () => {
  const nodes = [
    T,
    C,
    R('a', { branch: 'true' }),
    R('b', { branch: 'true' }),
    R('c', { branch: 'false' }),
  ];
  assert.deepEqual(codes(...nodes), []);
});

test('valid: one empty branch', () => {
  assert.deepEqual(codes(T, C, R('a', { branch: 'true' })), []);
});

test('invalid: no nodes', () => {
  assert.deepEqual(
    validateWorkflow({ nodes: [] }, reg).map((e) => e.code),
    ['NO_NODES'],
  );
  assert.deepEqual(
    validateWorkflow({}, reg).map((e) => e.code),
    ['NO_NODES'],
  );
});

test('invalid: first node is not a trigger', () => {
  assert.deepEqual(codes(R('a'), T), ['FIRST_NOT_TRIGGER']);
});

test('invalid: two triggers', () => {
  assert.deepEqual(codes(T, node('n2', 'trigger', 't.start'), R('a')), ['MULTIPLE_TRIGGERS']);
});

test('invalid: two conditions in a row', () => {
  const c2 = node('c2', 'condition', 't.if');
  assert.deepEqual(codes(T, C, c2, R('a', { branch: 'true' })), ['MULTIPLE_CONDITIONS']);
});

test('invalid: nested condition', () => {
  const c2 = node('c2', 'condition', 't.if', { branch: 'true' });
  assert.deepEqual(codes(T, C, c2, R('a', { branch: 'false' })), ['NESTED_CONDITION']);
});

test('invalid: branches merge (node after condition without branch)', () => {
  assert.deepEqual(codes(T, C, R('a', { branch: 'true' }), R('b')), ['MISSING_BRANCH']);
});

test('invalid: branch used before the condition', () => {
  assert.deepEqual(codes(T, R('a', { branch: 'true' }), C, R('b', { branch: 'false' })), [
    'UNEXPECTED_BRANCH',
  ]);
});

test('invalid: condition with both branches empty', () => {
  assert.deepEqual(codes(T, R('a'), C), ['EMPTY_CONDITION']);
});

test('invalid: no reaction', () => assert.deepEqual(codes(T), ['NO_REACTION']));

test('invalid: unknown block, kind mismatch, duplicate id', () => {
  assert.deepEqual(codes(T, node('a', 'reaction', 't.nope')), ['UNKNOWN_BLOCK']);
  assert.deepEqual(codes(T, node('a', 'reaction', 't.start')), ['KIND_MISMATCH']);
  assert.deepEqual(codes(T, R('n1')), ['DUPLICATE_NODE_ID']);
});

test('errors carry the id of the faulty node', () => {
  const [error] = validateWorkflow({ nodes: [T, node('boom', 'reaction', 't.nope')] }, reg);
  assert.equal(error.nodeId, 'boom');
});
