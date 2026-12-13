import { API_BASE_URL, DEMO_MODE } from '../config/env.js';

const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  constructor(message, status = 0, code = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function errorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export async function request(path, { method = 'GET', token, body, signal, includeEnvelope = false } = {}) {
  if (DEMO_MODE && method !== 'GET' && !['/auth/login', '/auth/logout'].includes(path)) {
    throw new ApiError('Demo mode is read-only.', 403);
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    cancel();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });

    if (response.status === 204) return null;
    const payload = await response.json().catch((error) => {
      if (controller.signal.aborted) throw error;
      return null;
    });
    if (!response.ok) {
      throw new ApiError(
        typeof payload?.error === 'string' ? payload.error : `The server could not complete the request (${response.status}).`,
        response.status,
        typeof payload?.code === 'string' ? payload.code : undefined,
      );
    }
    if (!payload || !Object.hasOwn(payload, 'data')) {
      throw new ApiError('The server returned an unexpected response.', response.status);
    }
    return includeEnvelope ? payload : payload.data;
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) throw error;
    if (timedOut) throw new ApiError('The request timed out. Please try again.');
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
