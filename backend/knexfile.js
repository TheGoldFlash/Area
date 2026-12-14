export default {
  client: 'pg',
  acquireConnectionTimeout: 2000,
  connection: process.env.DATABASE_URL,
  migrations: { directory: './migrations', tableName: 'knex_migrations' },
};
