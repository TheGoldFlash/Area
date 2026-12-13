export function createHookState(db) {
  return {
    async getCursor(workflowId) {
      const row = await db('hook_cursors').where({ workflow_id: workflowId }).first('cursor');
      return row ? row.cursor : null;
    },

    async setCursor(workflowId, cursor) {
      await db('hook_cursors')
        .insert({ workflow_id: workflowId, cursor, updated_at: db.fn.now() })
        .onConflict('workflow_id')
        .merge(['cursor', 'updated_at']);
    },

    async seenKeys(workflowId, keys) {
      if (keys.length === 0) return new Set();
      const rows = await db('hook_events')
        .where({ workflow_id: workflowId })
        .whereIn('event_key', keys)
        .select('event_key');
      return new Set(rows.map((row) => row.event_key));
    },
  };
}

export function lazyHookState() {
  let state;
  const get = async () => (state ??= createHookState((await import('../../db.js')).db));
  return {
    getCursor: async (...args) => (await get()).getCursor(...args),
    setCursor: async (...args) => (await get()).setCursor(...args),
    seenKeys: async (...args) => (await get()).seenKeys(...args),
  };
}
