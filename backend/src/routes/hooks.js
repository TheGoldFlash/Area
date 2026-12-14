import { Router, raw } from 'express';
import { HttpError } from '../errors.js';

export function createHooksRouter({ db, registry, state, run }) {
  const router = Router();

  router.post('/:token', raw({ type: () => true, limit: '1mb' }), async (req, res) => {
    const workflow = await db('workflows')
      .where({ webhook_token: req.params.token, enabled: true })
      .first();
    const trigger = workflow?.definition?.nodes?.find((n) => n.kind === 'trigger');
    const block =
      trigger && registry.hasBlock(trigger.type) ? registry.getBlock(trigger.type) : null;
    if (block?.trigger?.mode !== 'webhook') {
      throw new HttpError(404, 'not_found', 'Unknown webhook');
    }

    const event = await block.trigger.instance.handle({ workflow, req });
    if (!(await state.claimEvent(workflow.id, event.key))) {
      return res.status(200).json({ status: 'duplicate' });
    }

    run(workflow, event.data).catch((e) => console.error(`[hooks] ${workflow.id}: ${e.message}`));
    res.status(202).json({ status: 'accepted' });
  });
  return router;
}
