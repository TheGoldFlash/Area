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

test('conditions are not supported yet and fail the run clearly', async () => {
  const condition = { id: 'c1', kind: 'condition', type: 't.if', params: {} };
  const branch = { ...upper('a', 'x'), branch: 'true' };
  const result = await run(workflow(trigger, condition, branch));
  assert.equal(result.status, 'failed');
  assert.match(result.error, /#18/);
  assert.equal(calls.length, 0);
});

test('if the store fails, the run is not left running and the error is rethrown', async () => {
  const store = fakeStore({ failOnSave: true });
  await assert.rejects(run(workflow(trigger, upper('a', 'x')), store), /db down/);
  assert.equal(store.runs[0].status, 'failed');
});
