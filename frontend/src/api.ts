import { getToken, setToken } from './auth/session';

type ErrorDetail = { path?: string; nodeId?: string; code?: string; message: string };

export class ApiError extends Error {
  status: number;
  code: string;
  details: ErrorDetail[];

  constructor(status: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; auth?: boolean };

const baseUrl = (import.meta.env.VITE_API_URL?.trim() || '/api').replace(/\/+$/, '');

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, auth = true, ...init } = options;
  const token = auth ? getToken() : null;
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, 'network_error', 'Could not reach the server.');
  }

  if (response.status === 401 && token && getToken() === token) setToken(null);
  if (response.ok && response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'request_failed',
      error?.message ?? `Request failed (${response.status}).`,
      Array.isArray(error?.details) ? error.details : [],
    );
  }
  if (payload === undefined) {
    throw new ApiError(
      response.status,
      'invalid_response',
      'The server returned an invalid response.',
    );
  }
  return payload as T;
}
