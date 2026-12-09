import { HttpError } from '../errors.js';
import { RegistryError } from './errors.js';

export function toHttpError(err) {
  if (!(err instanceof RegistryError)) return err;
  if (err.code === 'BLOCK_NOT_FOUND' || err.code === 'SERVICE_NOT_FOUND') {
    return new HttpError(404, 'not_found', err.message);
  }
  if (err.code === 'INVALID_PARAMS') {
    return new HttpError(400, 'validation_failed', err.message, err.details);
  }
  return err;
}
