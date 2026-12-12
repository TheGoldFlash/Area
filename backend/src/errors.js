export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const CODES = {
  400: 'validation_failed',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  405: 'method_not_allowed',
  409: 'conflict',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
};

export function notFound(req, res, next) {
  next(new HttpError(404, 'not_found', `Route ${req.method} ${req.path} not found`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status ?? err.statusCode ?? 500;
  if (status >= 500) {
    console.error(err);
    return res
      .status(500)
      .json({ error: { code: 'internal_error', message: 'Internal server error' } });
  }
  const code =
    err instanceof HttpError
      ? err.code
      : err.type === 'entity.parse.failed'
        ? 'invalid_json'
        : (CODES[status] ?? 'bad_request');
  const details =
    err instanceof HttpError
      ? err.details
      : err.errors?.map((e) => ({ path: e.path, message: e.message }));
  res.status(status).json({ error: { code, message: err.message, ...(details && { details }) } });
}
