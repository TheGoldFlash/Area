const toJson = (value) => (value === undefined ? null : JSON.stringify(value));

/** Persistence of runs and node results (tables `runs` and `node_results`). */
export function createRunStore(db) {
  return {
    async createRun(workflowId) {
      const [run] = await db('runs').insert({ workflow_id: workflowId }).returning('*');
      return run;
    },

    async saveNodeResult(result) {
      await db('node_results').insert({
        run_id: result.runId,
        node_id: result.nodeId,
        status: result.status,
        input: toJson(result.input),
        output: toJson(result.output),
        error: result.error ?? null,
        started_at: result.startedAt,
        finished_at: result.finishedAt,
      });
    },

    async finishRun(runId, status, finishedAt) {
      await db('runs').where({ id: runId }).update({ status, finished_at: finishedAt });
    },
  };
}
