import { substitute } from './substitute.js';

export async function executeRun(
  workflow,
  triggerPayload,
  { store, registry, clock = () => new Date() },
) {
  const run = await store.createRun(workflow.id);
  const outputs = Object.create(null);
  let failure = null;
  let chosenBranch = null;

  try {
    for (const node of workflow.definition.nodes) {
      const params = node.params ?? {};

      if (node.branch !== undefined && node.branch !== chosenBranch) {
        const now = clock();
        await store.saveNodeResult({
          runId: run.id,
          nodeId: node.id,
          status: 'skipped',
          input: params,
          startedAt: now,
          finishedAt: now,
        });
        continue;
      }

      const startedAt = clock();
      let input = params;
      let result;

      try {
        if (node.kind !== 'trigger') input = substitute(params, outputs);
        const output = await runNode(node, input, { run, registry, outputs, triggerPayload });
        result = { status: 'succeeded', output };
      } catch (err) {
        result = { status: 'failed', error: describeError(err) };
      }

      await store.saveNodeResult({
        runId: run.id,
        nodeId: node.id,
        input,
        startedAt,
        finishedAt: clock(),
        ...result,
      });

      if (result.status === 'failed') {
        failure = result.error;
        break;
      }
      outputs[node.id] = result.output;
      if (node.kind === 'condition') chosenBranch = result.output.result ? 'true' : 'false';
    }
  } catch (err) {
    await store.finishRun(run.id, 'failed', clock());
    throw err;
  }

  const status = failure === null ? 'succeeded' : 'failed';
  await store.finishRun(run.id, status, clock());
  return failure === null ? { runId: run.id, status } : { runId: run.id, status, error: failure };
}

async function runNode(node, input, { run, registry, outputs, triggerPayload }) {
  if (node.kind === 'trigger') return triggerPayload;
  const block = registry.getBlock(node.type);
  const params = block.validate(input);
  const output = await block.execute({ params, outputs, run: { id: run.id } });
  if (node.kind === 'condition' && typeof output?.result !== 'boolean') {
    throw new Error(`Condition ${node.type} must publish a boolean "result"`);
  }
  return output;
}

function describeError(err) {
  const base = err instanceof Error ? err.message : String(err);
  const issues = Array.isArray(err?.details)
    ? err.details.map((i) => `${(i.path ?? []).join('.')}: ${i.message}`).join('; ')
    : '';
  return issues ? `${base} (${issues})` : base;
}
