import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import * as OpenApiValidator from 'express-openapi-validator';
import { parse } from 'yaml';
import { db } from './db.js';
import { notFound, errorHandler, HttpError } from './errors.js';
import { aboutRouter } from './routes/about.js';
import { authRouter } from './routes/auth.js';
import { requireAuth } from './auth/requireAuth.js';
import { workflowsRouter } from './routes/workflows.js';
import { healthHandler } from './health.js';
import { createHooksRouter } from './routes/hooks.js';
import { createHookState } from './blocks/base/hook-state.js';
import { registry } from './blocks/registry.js';
import { runWorkflow } from './engine/index.js';

const specPath = fileURLToPath(new URL('../openapi.yaml', import.meta.url));
const spec = parse(readFileSync(specPath, 'utf8'));

export const app = express();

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

app.get('/health', healthHandler);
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
