import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { BlockRegistry } from '../src/blocks/registry.js';
import { defineBlock } from '../src/blocks/block.js';
import { defineService } from '../src/blocks/service.js';
import { executeRun } from '../src/engine/execute-run.js';

const calls = [];
const reg = new BlockRegistry();
reg.registerService(
  defineService({
    name: 't',
    blocks: [
      defineBlock({
        id: 't.upper',
        kind: 'reaction',
        params: z.object({ text: z.string() }),
        publishes: z.object({ text: z.string() }),
        async execute({ params, outputs }) {
          calls.push({ text: params.text, outputs });
          return { text: params.text.toUpperCase() };
        },
      }),
      defineBlock({
        id: 't.condition',
        kind: 'condition',
        params: z.object({ result: z.boolean() }),
        publishes: z.object({ result: z.boolean() }),
        async execute({ params }) {
          return { result: params.result };
        },
      }),
      defineBlock({
        id: 't.boom',
        kind: 'reaction',
        async execute() {
          throw new Error('boom');
        },
      }),
    ],
  }),
);

function fakeStore({ failOnSave = false } = {}) {
  const store = {
    runs: [],
    results: [],
    async createRun(workflowId) {
      const run = { id: `run-${store.runs.length + 1}`, workflowId, status: 'running' };
      store.runs.push(run);
      return run;
    },
    async saveNodeResult(result) {
      if (failOnSave) throw new Error('db down');
      store.results.push(result);
    },
    async finishRun(id, status, finishedAt) {
      Object.assign(
        store.runs.find((r) => r.id === id),
        { status, finishedAt },
      );
    },
  };
  return store;
}

let tick = 0;
const clock = () => new Date(1_000 * ++tick);

const trigger = { id: 'n1', kind: 'trigger', type: 't.start', params: {} };
const upper = (id, text) => ({ id, kind: 'reaction', type: 't.upper', params: { text } });
const condition = (result) => ({
  id: 'c1',
  kind: 'condition',
  type: 't.condition',
  params: { result },
});
const boom = { id: 'boom', kind: 'reaction', type: 't.boom', params: {} };
const workflow = (...nodes) => ({ id: 'wf-1', definition: { nodes } });
const run = (wf, store = fakeStore(), payload = { subject: 'hi' }) =>
  executeRun(wf, payload, { store, registry: reg, clock });

test.beforeEach(() => {
  calls.length = 0;
});

test('runs the nodes in order and stores one result per node', async () => {
  const store = fakeStore();
  const result = await run(workflow(trigger, upper('a', 'x'), upper('b', 'y')), store);

  assert.deepEqual(result, { runId: 'run-1', status: 'succeeded' });
  assert.deepEqual(
    calls.map((c) => c.text),
    ['x', 'y'],
  );
  assert.deepEqual(
    store.results.map((r) => [r.nodeId, r.status]),
    [
      ['n1', 'succeeded'],
      ['a', 'succeeded'],
      ['b', 'succeeded'],
    ],
  );
  assert.equal(store.runs[0].status, 'succeeded');
  assert.ok(store.runs[0].finishedAt);
});

test('the trigger result holds the payload and is not executed', async () => {
  const store = fakeStore();
  await run(workflow(trigger, upper('a', 'x')), store, { subject: 'hello' });
  assert.deepEqual(store.results[0].output, { subject: 'hello' });
});

test('stores input, output and timing of each node', async () => {
  const store = fakeStore();
  await run(workflow(trigger, upper('a', 'x')), store);
  const a = store.results[1];
  assert.deepEqual(a.input, { text: 'x' });
  assert.deepEqual(a.output, { text: 'X' });
  assert.ok(a.finishedAt > a.startedAt);
});

test('blocks receive the outputs of the previous nodes', async () => {
  await run(workflow(trigger, upper('a', 'x'), upper('b', 'y')));
  assert.deepEqual(calls[1].outputs.a, { text: 'X' });
});

test('substitutes params from earlier node outputs', async () => {
  const store = fakeStore();
  await run(workflow(trigger, upper('a', 'x'), upper('b', '{{ a.text }}')), store);

  assert.deepEqual(
    calls.map((call) => call.text),
    ['x', 'X'],
  );
  assert.deepEqual(store.results[2].input, { text: 'X' });
});

test('outputs safely store a node with id __proto__', async () => {
  const payload = { subject: 'hello' };
  await run(workflow({ ...trigger, id: '__proto__' }, upper('a', 'x')), fakeStore(), payload);

  assert.equal(Object.getPrototypeOf(calls[0].outputs), null);
  assert.equal(Object.hasOwn(calls[0].outputs, '__proto__'), true);
  assert.deepEqual(calls[0].outputs.__proto__, payload);
});

test('a failing node stops the run as failed and stores its error', async () => {
  const store = fakeStore();
  const result = await run(workflow(trigger, upper('a', 'x'), boom, upper('c', 'z')), store);

  assert.equal(result.status, 'failed');
  assert.equal(result.error, 'boom');
  assert.deepEqual(
    store.results.map((r) => [r.nodeId, r.status]),
    [
      ['n1', 'succeeded'],
      ['a', 'succeeded'],
      ['boom', 'failed'],
    ],
  );
  assert.equal(store.results[2].error, 'boom');
  assert.deepEqual(
    calls.map((c) => c.text),
    ['x'],
  ); // "c" never ran
  assert.equal(store.runs[0].status, 'failed');
  assert.ok(store.runs[0].finishedAt);
});

test('invalid params fail the node without executing it', async () => {
  const store = fakeStore();
  const bad = { id: 'a', kind: 'reaction', type: 't.upper', params: { text: 1 } };
  const result = await run(workflow(trigger, bad), store);

  assert.equal(result.status, 'failed');
  assert.match(result.error, /invalid params/);
  assert.match(result.error, /text/);
  assert.equal(calls.length, 0);
});

test('an unknown block fails the node', async () => {
  const ghost = { id: 'a', kind: 'reaction', type: 't.ghost', params: {} };
  const result = await run(workflow(trigger, ghost));
  assert.equal(result.status, 'failed');
  assert.match(result.error, /Unknown block/);
});

test('only the branch selected by a condition executes', async () => {
  for (const selected of [true, false]) {
    const store = fakeStore();
    const result = await run(
      workflow(
        trigger,
        condition(selected),
        { ...upper('yes', 'yes'), branch: 'true' },
        { ...upper('no', 'no'), branch: 'false' },
      ),
      store,
    );

    assert.equal(result.status, 'succeeded');
    assert.deepEqual(
      store.results.slice(2).map(({ nodeId, status }) => [nodeId, status]),
      selected
        ? [
            ['yes', 'succeeded'],
            ['no', 'skipped'],
          ]
        : [
            ['yes', 'skipped'],
            ['no', 'succeeded'],
          ],
    );
    assert.deepEqual(
      calls.map(({ text }) => text),
      [selected ? 'yes' : 'no'],
    );
    calls.length = 0;
  }
});

test('if the store fails, the run is not left running and the error is rethrown', async () => {
  const store = fakeStore({ failOnSave: true });
  await assert.rejects(run(workflow(trigger, upper('a', 'x')), store), /db down/);
  assert.equal(store.runs[0].status, 'failed');
});

test('substitutes values from the trigger and from earlier nodes', async () => {
  const store = fakeStore();
  await run(
    workflow(trigger, upper('a', 'Re: {{ n1.subject }}'), upper('b', '{{ a.text }}!')),
    store,
  );
  assert.deepEqual(
    calls.map((c) => c.text),
    ['Re: hi', 'RE: HI!'],
  );
  assert.deepEqual(store.results[1].input, { text: 'Re: hi' });
});

test('a missing value fails the node, stores the error and stops the run', async () => {
  const store = fakeStore();
  const result = await run(workflow(trigger, upper('a', '{{ n1.nope }}'), upper('b', 'z')), store);

  assert.equal(result.status, 'failed');
  assert.match(result.error, /n1\.nope/);
  assert.equal(calls.length, 0);
  assert.equal(store.results[1].status, 'failed');
  assert.equal(store.results.length, 2);
});

test('a node id like __proto__ does not pollute anything', async () => {
  const result = await run(workflow(trigger, upper('__proto__', 'x')));
  assert.equal(result.status, 'succeeded');
  assert.equal({}.text, undefined);
});
