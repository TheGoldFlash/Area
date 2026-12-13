import { PgBoss } from 'pg-boss';
import { db } from '../db.js';
import { registry } from '../blocks/registry.js';
import { runWorkflow } from '../engine/index.js';

const QUEUE = 'poll-triggers';

function cronFor(seconds) {
  if (seconds < 60) return `*/${seconds} * * * * *`;
  return `*/${Math.round(seconds / 60)} * * * *`;
}

export async function startScheduler(intervalSeconds) {
  const boss = new PgBoss(process.env.DATABASE_URL);
  boss.on('error', (err) => console.error('[scheduler]', err));
  await boss.start();
  await boss.createQueue(QUEUE);
  await boss.schedule(QUEUE, cronFor(intervalSeconds), null, {
    precision: intervalSeconds < 60 ? 'second' : 'minute',
  });
  await boss.work(QUEUE, async () => {
    await pollEnabledWorkflows();
  });
  console.log(`[scheduler] polling every ${intervalSeconds}s`);
  return boss;
}

export async function pollEnabledWorkflows() {
  const workflows = await db('workflows').where({ enabled: true });
  for (const workflow of workflows) {
    try {
      await pollWorkflow(workflow);
    } catch (err) {
      console.error(`[scheduler] workflow ${workflow.id}: ${err.message}`);
    }
  }
}

async function claimEvent(workflowId, key) {
  const inserted = await db('hook_events')
    .insert({ workflow_id: workflowId, event_key: String(key) })
    .onConflict(['workflow_id', 'event_key'])
    .ignore()
    .returning('id');
  return inserted.length > 0;
}

async function pollWorkflow(workflow) {
  const trigger = workflow.definition.nodes[0];
  const block = registry.getBlock(trigger.type);
  const params = block.validate(trigger.params ?? {});
  const events = await block.execute({ params, workflow: { id: workflow.id } });

  for (const event of events ?? []) {
    if (event.key == null) {
      console.warn(`[scheduler] workflow ${workflow.id}: event without key, skipped`);
      continue;
    }
    if (!(await claimEvent(workflow.id, event.key))) continue;
    await runWorkflow(workflow, event.data);
  }
}
