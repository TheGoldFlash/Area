export function normalizeServerUrl(value) {
  const input = value.trim();
  if (!/^https?:\/\/[^/]/i.test(input) || /[\s\\?#]/.test(input)) {
    return null;
  }

  try {
    const url = new URL(input);
    if (!url.hostname || url.username || url.password) {
      return null;
    }
    return url.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export async function checkServer(serverUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${serverUrl}/health`, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`The health endpoint returned HTTP ${response.status}.`);
    }

    const health = await response.json().catch(() => null);
    if (health?.status !== 'ok') {
      throw new Error('The server did not return the expected health response.');
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('The connection timed out.');
    }
    if (error instanceof TypeError) {
      throw new Error('Could not reach the server. Check the URL and your network.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function authRequest(serverUrl, path, { body, token } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${serverUrl}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error = new Error(data?.error?.message || `Request failed (HTTP ${response.status}).`);
      error.status = response.status;
      throw error;
    }
    if (!data || typeof data !== 'object') {
      throw new Error('The server returned an unexpected response.');
    }
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('The request timed out.');
    if (error instanceof TypeError) throw new Error('Could not reach the server.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
