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
