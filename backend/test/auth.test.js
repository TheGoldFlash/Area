import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';

const skip = /_test(\?|$)/.test(process.env.DATABASE_URL ?? '')
  ? false
  : 'needs DATABASE_URL pointing to a *_test database';

process.env.JWT_SECRET ??= 'test-secret-only-for-tests-at-least-32-chars';
process.env.HOOK_INTERVAL_SECONDS = '0';

let request, app, db;
const user = { username: 'alice', email: 'Alice@Test.com', password: 'supersecret' };

before(async () => {
  if (skip) return;
  ({ default: request } = await import('supertest'));
  ({ app } = await import('../src/app.js'));
  ({ db } = await import('../src/db.js'));
  await db.migrate.latest();
});

beforeEach(async () => {
  if (!skip) await db.raw('TRUNCATE users CASCADE');
});

after(async () => {
  if (!skip) await db.destroy();
});

async function register(body = user) {
  return request(app).post('/auth/register').send(body);
}

async function login(email = user.email, password = user.password) {
  return request(app).post('/auth/login').send({ email, password });
}

test('register: 201, email lowercased, no password hash returned', { skip }, async () => {
  const res = await register();
  assert.equal(res.status, 201);
  assert.equal(res.body.email, 'alice@test.com');
  assert.equal(res.body.password_hash, undefined);
  const row = await db('users').where({ username: 'alice' }).first();
  assert.match(row.password_hash, /^\$argon2id\$/);
});

test('register: invalid body gives 400 with every problem', { skip }, async () => {
  const res = await register({ username: 'a', email: 'nope' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'validation_failed');
  assert.equal(res.body.error.details.length, 3);
});

test('register: duplicate username or email (any case) gives 409', { skip }, async () => {
  await register();
  const sameName = await register({ ...user, email: 'other@test.com' });
  assert.equal(sameName.status, 409);
  assert.equal(sameName.body.error.code, 'username_taken');
  const sameEmail = await register({ ...user, username: 'bob', email: 'ALICE@test.com' });
  assert.equal(sameEmail.status, 409);
  assert.equal(sameEmail.body.error.code, 'email_taken');
});

test('login: valid credentials return a token that works on /me', { skip }, async () => {
  await register();
  const res = await login();
  assert.equal(res.status, 200);
  assert.ok(res.body.token);
  const me = await request(app).get('/me').set('Authorization', `Bearer ${res.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.username, 'alice');
});

test('login: wrong password and unknown email give the same 401', { skip }, async () => {
  await register();
  const wrongPassword = await login(user.email, 'wrongpass');
  const unknownEmail = await login('nobody@test.com', user.password);
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.body.error.code, 'invalid_credentials');
  assert.deepEqual(unknownEmail.body, wrongPassword.body);
});

test('/me: missing, invalid and expired tokens give 401', { skip }, async () => {
  await register();
  const missing = await request(app).get('/me');
  assert.equal(missing.status, 401);

  const invalid = await request(app).get('/me').set('Authorization', 'Bearer abc');
  assert.equal(invalid.body.error.code, 'invalid_token');

  const { id } = await db('users').where({ username: 'alice' }).first();
  const expired = await new SignJWT({ username: 'alice' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  const res = await request(app).get('/me').set('Authorization', `Bearer ${expired}`);
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'token_expired');
});

test('logout: 204 with a valid token', { skip }, async () => {
  await register();
  const { body } = await login();
  const res = await request(app).post('/auth/logout').set('Authorization', `Bearer ${body.token}`);
  assert.equal(res.status, 204);
});
