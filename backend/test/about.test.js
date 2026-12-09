import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { z } from 'zod';
import { BlockRegistry, registry } from '../src/blocks/registry.js';
import { defineBlock } from '../src/blocks/block.js';
import { defineService } from '../src/blocks/service.js';
import { registerAllServices } from '../src/blocks/index.js';
import { echoService } from '../src/blocks/echo/index.js';
import { buildAbout } from '../src/about/buildAbout.js';
import { aboutRouter } from '../src/routes/about.js';

function makeBlock(id, kind) {
  return defineBlock({
    id,
    kind,
    description: `block ${id}`,
    params: z.object({ foo: z.string() }),
    publishes: z.object({ bar: z.number() }),
    async execute() {
      return { bar: 1 };
    },
  });
}

test('exposes schemaVersion and the list of services', () => {
  const r = new BlockRegistry();
  r.registerService(echoService);
  const about = buildAbout(r);
  assert.equal(about.schemaVersion, 1);
  assert.equal(about.services.length, 1);
  assert.equal(about.services[0].name, 'echo');
  assert.equal(about.services[0].description, 'Test service');
});

test('echo.say exposes id, kind, params and publishes', () => {
  const r = new BlockRegistry();
  r.registerService(echoService);
  const [echo] = buildAbout(r).services;
  const say = echo.reactions.find((b) => b.id === 'echo.say');

  assert.ok(say);
  assert.equal(say.kind, 'reaction');
  assert.equal(say.description, '');
  assert.equal(say.params.type, 'object');
  assert.equal(say.params.properties.text.type, 'string');
  assert.deepEqual(say.params.required, ['text']);
  assert.equal(say.publishes.properties.echoed.type, 'string');
});

test('sorts blocks by kind', () => {
  const r = new BlockRegistry();
  r.registerService(
    defineService({
      name: 'demo',
      blocks: [
        makeBlock('demo.on_event', 'trigger'),
        makeBlock('demo.is_ok', 'condition'),
        makeBlock('demo.do_it', 'reaction'),
      ],
    }),
  );
  const [demo] = buildAbout(r).services;
  assert.deepEqual(
    demo.actions.map((b) => b.id),
    ['demo.on_event'],
  );
  assert.deepEqual(
    demo.conditions.map((b) => b.id),
    ['demo.is_ok'],
  );
  assert.deepEqual(
    demo.reactions.map((b) => b.id),
    ['demo.do_it'],
  );
});

test('no second catalogue: a new service shows up with no other change', () => {
  const r = new BlockRegistry();
  assert.deepEqual(buildAbout(r).services, []);

  r.registerService(defineService({ name: 'fresh', blocks: [makeBlock('fresh.ping', 'trigger')] }));
  const ids = buildAbout(r).services.flatMap((s) => s.actions.map((b) => b.id));
  assert.deepEqual(ids, ['fresh.ping']);
});

test('GET /about.json answers 200 with JSON from the global registry', async (t) => {
  registerAllServices(registry);

  const app = express();
  app.use(aboutRouter);
  const server = app.listen(0);
  t.after(() => server.close());

  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}/about.json`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);

  const body = await res.json();
  assert.equal(body.schemaVersion, 1);
  assert.ok(body.services.some((s) => s.name === 'echo'));
});
