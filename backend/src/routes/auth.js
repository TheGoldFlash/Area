import { Router } from 'express';
import argon2 from 'argon2';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { signToken } from '../auth/jwt.js';
import { requireAuth } from '../auth/requireAuth.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { username, email, password } = req.body; // already validated by openapi.yaml
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  try {
    const [user] = await db('users')
      .insert({ username, email: email.toLowerCase(), password_hash: passwordHash })
      .returning(['id', 'username', 'email', 'created_at']);
    res.status(201).json(user);
  } catch (err) {
    if (err.code === '23505') {
      // Postgres unique violation
      const field = err.constraint === 'users_username_unique' ? 'username' : 'email';
      throw new HttpError(409, `${field}_taken`, `This ${field} is already used`);
    }
    throw err;
  }
});

const DUMMY_HASH = await argon2.hash('timing-equalizer');

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await db('users').whereRaw('lower(email) = lower(?)', [email]).first();
  const valid = await argon2.verify(user?.password_hash ?? DUMMY_HASH, password);
  if (!user || !valid) {
    throw new HttpError(401, 'invalid_credentials', 'Invalid email or password');
  }
  const token = await signToken(user);
  res.json({ token, user: { id: user.id, username: user.username, email: user.email } });
});

authRouter.post('/logout', requireAuth, (req, res) => {
  res.status(204).end();
});
