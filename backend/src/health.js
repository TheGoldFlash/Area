import { db } from './db.js';

const TIMEOUT_MS = 500;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function checkDatabase() {
  const start = performance.now();
  try {
    await withTimeout(db.raw('select 1'), TIMEOUT_MS);
    return { status: 'up', latencyMs: Math.round(performance.now() - start) };
  } catch {
    return { status: 'down', latencyMs: Math.round(performance.now() - start) };
  }
}

export async function healthHandler(req, res) {
  const database = await checkDatabase();
  const ok = database.status === 'up';
  res.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'fail',
    checks: { database },
  });
}
