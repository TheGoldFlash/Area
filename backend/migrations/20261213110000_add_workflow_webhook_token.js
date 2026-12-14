import { randomBytes } from 'node:crypto';

export async function up(knex) {
  await knex.schema.alterTable('workflows', (t) => {
    t.text('webhook_token').unique();
  });
  const rows = await knex('workflows').select('id');
  for (const { id } of rows) {
    await knex('workflows')
      .where({ id })
      .update({ webhook_token: randomBytes(24).toString('base64url') });
  }
}

export async function down(knex) {
  await knex.schema.alterTable('workflows', (t) => {
    t.dropColumn('webhook_token');
  });
}
