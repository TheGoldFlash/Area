export async function up(knex) {
  await knex.schema.createTable('hook_cursors', (t) => {
    t.uuid('workflow_id').primary().references('workflows.id').onDelete('CASCADE');
    t.text('cursor').notNullable();
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex) {
  await knex.schema.dropTable('hook_cursors');
}
