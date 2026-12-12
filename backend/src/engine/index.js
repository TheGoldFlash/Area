import { db } from '../db.js';
import { registry } from '../blocks/registry.js';
import { createRunStore } from './run-store.js';
import { executeRun } from './execute-run.js';

export function runWorkflow(workflow, triggerPayload) {
  return executeRun(workflow, triggerPayload, { store: createRunStore(db), registry });
}
