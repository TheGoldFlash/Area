import { HttpError } from '../errors.js';
import { RegistryError } from './errors.js';

const NOT_FOUND = new Set(['NODE_NOT_FOUND', 'SERVICE_NOT_FOUND']);

export function toHttpError(err) {
  if (err instanceof RegistryError && NOT_FOUND.has(err.code)) {
    return new HttpError(404, 'not_found', err.message);
  }
  return err;
}
