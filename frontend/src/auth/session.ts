const storageKey = 'area.auth.token';
const listeners = new Set<() => void>();

function readToken() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

let token = readToken();

export function getToken() {
  return token;
}

export function setToken(nextToken: string | null) {
  token = nextToken;
  try {
    if (nextToken) localStorage.setItem(storageKey, nextToken);
    else localStorage.removeItem(storageKey);
  } catch {
    // The current tab can still use the in-memory session if storage is unavailable.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToToken(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

window.addEventListener('storage', (event) => {
  if (event.key === storageKey || event.key === null) {
    token = readToken();
    listeners.forEach((listener) => listener());
  }
});
