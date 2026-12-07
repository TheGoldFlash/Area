export async function up(knex) {
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('username', 50).notNullable().unique();
    t.string('email', 255).notNullable();
    t.text('password_hash').notNullable();
    t.timestamp('confirmed_at', { useTz: true }).nullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw('CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email))');
}
export async function down(knex) {
  await knex.schema.dropTable('users');
}
