export async function executeRun(
  workflow,
  triggerPayload,
  { store, registry, clock = () => new Date() },
) {
  const run = await store.createRun(workflow.id);
  const outputs = {};
  let failure = null;

  try {
    for (const node of workflow.definition.nodes) {
      const input = node.params ?? {};
      const startedAt = clock();
      let result;

      try {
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
  if (node.kind === 'condition') {
    throw new Error('Conditions are not supported yet (see #18)');
  }
  const block = registry.getBlock(node.type);
  const params = block.validate(input);
  return block.execute({ params, outputs, run: { id: run.id } });
}

function describeError(err) {
  const base = err instanceof Error ? err.message : String(err);
  const issues = Array.isArray(err?.details)
    ? err.details.map((i) => `${(i.path ?? []).join('.')}: ${i.message}`).join('; ')
    : '';
  return issues ? `${base} (${issues})` : base;
}
