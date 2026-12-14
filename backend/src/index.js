import { app } from './app.js';
import { db } from './db.js';
import { registerAllServices } from './blocks/index.js';
import { startScheduler } from './hooks/scheduler.js';

const port = process.env.PORT || 8080;

registerAllServices();
await db.migrate.latest();

const hookInterval = Number(process.env.HOOK_INTERVAL_SECONDS ?? 30);
if (hookInterval > 0) await startScheduler(hookInterval); // 0 = off (tests)

app.listen(port, () => console.log(`Backend listening on ${port}`));
