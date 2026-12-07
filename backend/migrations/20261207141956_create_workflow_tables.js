export async function up(knex) {
  await knex.schema.createTable('workflows', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('owner_id').notNullable().references('users.id').onDelete('CASCADE').index();
    t.string('name', 100).notNullable();
    t.boolean('enabled').notNullable().defaultTo(false);
    t.jsonb('definition').notNullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('runs', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('workflow_id').notNullable().references('workflows.id').onDelete('CASCADE');
    t.enu('status', ['running', 'succeeded', 'failed']).notNullable().defaultTo('running');
    t.timestamp('started_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('finished_at', { useTz: true });
    t.index(['workflow_id', 'started_at']);
  });

  await knex.schema.createTable('node_results', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('run_id').notNullable().references('runs.id').onDelete('CASCADE').index();
    t.text('node_id').notNullable();
    t.enu('status', ['succeeded', 'failed', 'skipped']).notNullable();
    t.jsonb('input');
    t.jsonb('output');
    t.text('error');
    t.timestamp('started_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('finished_at', { useTz: true });
  });

  await knex.schema.createTable('hook_events', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('workflow_id').notNullable().references('workflows.id').onDelete('CASCADE');
    t.text('event_key').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.unique(['workflow_id', 'event_key']);
  });
}

export async function down(knex) {
  await knex.schema.dropTable('hook_events');
  await knex.schema.dropTable('node_results');
  await knex.schema.dropTable('runs');
  await knex.schema.dropTable('workflows');
}
