import { verifyToken } from './jwt.js';
import { HttpError } from '../errors.js';

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'unauthorized', 'Missing bearer token');
  }
  try {
    const payload = await verifyToken(token);
    req.user = { id: payload.sub, username: payload.username };
  } catch (err) {
    if (err.code === 'ERR_JWT_EXPIRED') throw new HttpError(401, 'token_expired', 'Token expired');
    throw new HttpError(401, 'invalid_token', 'Invalid token');
  }
  next();
}
