import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { BlockRegistry } from '../src/blocks/registry.js';
import { defineBlock } from '../src/blocks/block.js';
import { defineService } from '../src/blocks/service.js';
import { parseReferences } from '../src/workflows/references.js';
import { validateKeyPaths } from '../src/workflows/key-paths.js';
import { validateWorkflow } from '../src/workflows/validateWorkflow.js';

const block = (id, kind, publishes) =>
  defineBlock({ id, kind, publishes, execute: async () => ({}) });
const reg = new BlockRegistry();
reg.registerService(
  defineService({
    name: 't',
    blocks: [
      block('t.start', 'trigger', z.object({ subject: z.string(), body: z.string() })),
      block('t.if', 'condition'),
      block('t.act', 'reaction', z.object({ id: z.string() })),
    ],
  }),
);

const node = (id, kind, type, extra) => ({ id, kind, type, params: {}, ...extra });
const T = node('n1', 'trigger', 't.start');
const C = node('c1', 'condition', 't.if');
const R = (id, text, extra) => node(id, 'reaction', 't.act', { params: { text }, ...extra });
const run = (...nodes) => validateKeyPaths(nodes, reg);
const codes = (...nodes) => run(...nodes).map((e) => e.code);

test('parser: finds references with or without spaces', () => {
  const refs = parseReferences('Hi {{n1.subject}} and {{ n1.body }}!');
  assert.deepEqual(
    refs.map((r) => [r.node, r.key, r.valid]),
    [
      ['n1', 'subject', true],
      ['n1', 'body', true],
    ],
  );
});

test('parser: flags malformed references and ignores plain text', () => {
  assert.equal(parseReferences('{{ oops }}')[0].valid, false);
  assert.equal(parseReferences('{{ a.b.c }}')[0].valid, false);
  assert.deepEqual(parseReferences('no template here'), []);
});

test('valid: references to earlier nodes and declared keys', () => {
  assert.deepEqual(codes(T, R('a', 'Hi {{ n1.subject }}: {{n1.body}}'), R('b', '{{ a.id }}')), []);
});

test('valid: nested params and arrays are walked', () => {
  const a = node('a', 'reaction', 't.act', {
    params: { headers: { x: '{{ n1.subject }}' }, list: ['{{ n1.body }}'] },
  });
  assert.deepEqual(codes(T, a), []);
});

test('valid: a branch can read the nodes before the condition and its own branch', () => {
  const nodes = [
    T,
    C,
    R('a', '{{ n1.subject }}', { branch: 'true' }),
    R('b', '{{ a.id }}', { branch: 'true' }),
  ];
  assert.deepEqual(codes(...nodes), []);
});

test('invalid: undeclared key names the param and the bad path', () => {
  const [error] = run(T, R('a', 'Hi {{ n1.subjet }}'));
  assert.equal(error.code, 'UNKNOWN_KEY');
  assert.equal(error.nodeId, 'a');
  assert.match(error.message, /params\.text/);
  assert.match(error.message, /\{\{ n1\.subjet \}\}/);
  assert.match(error.message, /subject, body/);
});

test('invalid: the path inside nested params is reported', () => {
  const a = node('a', 'reaction', 't.act', { params: { headers: { x: '{{ n1.nope }}' } } });
  assert.match(run(T, a)[0].message, /params\.headers\.x/);
});

test('invalid: unknown node', () => {
  assert.deepEqual(codes(T, R('a', '{{ ghost.id }}')), ['UNKNOWN_NODE']);
});

test('invalid: reference to a later node', () => {
  assert.deepEqual(codes(T, R('a', '{{ b.id }}'), R('b', 'x')), ['NODE_NOT_BEFORE']);
});

test('invalid: reference to itself', () => {
  assert.deepEqual(codes(T, R('a', '{{ a.id }}')), ['NODE_NOT_BEFORE']);
});

test('invalid: reference to the other branch', () => {
  const nodes = [T, C, R('a', 'x', { branch: 'true' }), R('b', '{{ a.id }}', { branch: 'false' })];
  assert.deepEqual(codes(...nodes), ['OTHER_BRANCH']);
});

test('invalid: malformed reference', () => {
  assert.deepEqual(codes(T, R('a', '{{ oops }}')), ['INVALID_REFERENCE']);
});

test('validateWorkflow runs the key path checks on save', () => {
  const errors = validateWorkflow({ nodes: [T, R('a', '{{ n1.subjet }}')] }, reg);
  assert.deepEqual(
    errors.map((e) => e.code),
    ['UNKNOWN_KEY'],
  );
});

test('validateWorkflow reports the structure first, not the references', () => {
  const errors = validateWorkflow({ nodes: [R('a', '{{ ghost.id }}'), T] }, reg);
  assert.deepEqual(
    errors.map((e) => e.code),
    ['FIRST_NOT_TRIGGER'],
  );
});
