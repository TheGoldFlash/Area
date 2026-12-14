import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth/requireAuth.js';
import { HttpError } from '../errors.js';
import { validateWorkflow } from '../workflows/validateWorkflow.js';
import { generateWebhookToken } from '../workflows/webhook-token.js';

export const workflowsRouter = Router();
workflowsRouter.use(requireAuth);

const COLUMNS = [
  'id',
  'name',
  'enabled',
  'definition',
  'webhook_token',
  'created_at',
  'updated_at',
];

function checkDefinition(definition) {
  const errors = validateWorkflow(definition);
  if (errors.length > 0) {
    throw new HttpError(400, 'invalid_workflow', 'The workflow is not valid', errors);
  }
}

function owned(req) {
  return db('workflows').where({ id: req.params.id, owner_id: req.user.id });
}

function notFound() {
  return new HttpError(404, 'workflow_not_found', 'Workflow not found');
}

workflowsRouter.get('/', async (req, res) => {
  const workflows = await db('workflows')
    .select('id', 'name', 'enabled', 'created_at', 'updated_at')
    .where({ owner_id: req.user.id })
    .orderBy('updated_at', 'desc');
  res.json(workflows);
});

workflowsRouter.get('/:id', async (req, res) => {
  const workflow = await owned(req).select(COLUMNS).first();
  if (!workflow) throw notFound();
  res.json(workflow);
});

workflowsRouter.post('/', async (req, res) => {
  const { name, definition, enabled = false } = req.body;
  checkDefinition(definition);
  const [workflow] = await db('workflows')
    .insert({
      owner_id: req.user.id,
      name,
      enabled,
      definition: JSON.stringify(definition),
      webhook_token: generateWebhookToken(),
    })
    .returning(COLUMNS);
  res.status(201).json(workflow);
});

workflowsRouter.put('/:id', async (req, res) => {
  const { name, definition } = req.body;
  checkDefinition(definition);
  const [workflow] = await owned(req)
    .update({ name, definition: JSON.stringify(definition), updated_at: db.fn.now() })
    .returning(COLUMNS);
  if (!workflow) throw notFound();
  res.json(workflow);
});

workflowsRouter.patch('/:id/enabled', async (req, res) => {
  const [workflow] = await owned(req)
    .update({ enabled: req.body.enabled, updated_at: db.fn.now() })
    .returning(COLUMNS);
  if (!workflow) throw notFound();
  res.json(workflow);
});

workflowsRouter.delete('/:id', async (req, res) => {
  const deleted = await owned(req).del();
  if (deleted === 0) throw notFound();
  res.status(204).end();
});
