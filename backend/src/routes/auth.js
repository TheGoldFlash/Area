import { Router } from 'express';
import argon2 from 'argon2';
import { db } from '../db.js';
import { HttpError } from '../errors.js';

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
