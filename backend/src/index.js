import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import * as OpenApiValidator from 'express-openapi-validator';
import { parse } from 'yaml';
import { db } from './db.js';
import { notFound, errorHandler } from './errors.js';
import { aboutRouter } from './routes/about.js';
import { registerAllServices } from './blocks/index.js';
import { authRouter } from './routes/auth.js';
import { requireAuth } from './auth/requireAuth.js';
import { HttpError } from './errors.js';
import { workflowsRouter } from './routes/workflows.js';
import { createHooksRouter } from './routes/hooks.js';
import { createHookState } from './blocks/base/hook-state.js';
import { registry } from './blocks/registry.js';
import { runWorkflow } from './engine/index.js';

const app = express();
const port = process.env.PORT || 8080;

const specPath = fileURLToPath(new URL('../openapi.yaml', import.meta.url));
const spec = parse(readFileSync(specPath, 'utf8'));

app.use(
  '/hooks',
  createHooksRouter({ db, registry, state: createHookState(db), run: runWorkflow }),
);

app.use(express.json());

app.get('/openapi.json', (req, res) => res.json(spec));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));

app.use(
  OpenApiValidator.middleware({
    apiSpec: specPath,
    validateRequests: { allErrors: true },
  }),
);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.use('/auth', authRouter);

app.get('/me', requireAuth, async (req, res) => {
  const user = await db('users')
    .select('id', 'username', 'email', 'confirmed_at', 'created_at')
    .where({ id: req.user.id })
    .first();
  if (!user) throw new HttpError(401, 'invalid_token', 'User no longer exists');
  res.json(user);
});

app.use('/workflows', workflowsRouter);

app.use(aboutRouter);
app.use(notFound);
app.use(errorHandler);

registerAllServices();
await db.migrate.latest();

import { startScheduler } from './hooks/scheduler.js';

const hookInterval = Number(process.env.HOOK_INTERVAL_SECONDS ?? 30);
if (hookInterval > 0) await startScheduler(hookInterval); // 0 = off (tests)

app.listen(port, () => console.log(`Backend listening on ${port}`));
