import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes } from 'react-router';
import { api } from './api';
import AuthPage from './auth/AuthPage';
import WorkflowList from './workflows/WorkflowList';
import { getToken, setToken, subscribeToToken } from './auth/session';

const WorkflowBuilder = lazy(() => import('./workflows/WorkflowBuilder'));

function PublicLayout() {
  const token = useSyncExternalStore(subscribeToToken, getToken);
  return token ? <Navigate to="/workflows" replace /> : <Outlet />;
}

function PrivateLayout() {
  const token = useSyncExternalStore(subscribeToToken, getToken);
  return token ? <Outlet /> : <Navigate to="/login" replace />;
}

function Home() {
  const token = useSyncExternalStore(subscribeToToken, getToken);
  return <Navigate to={token ? '/workflows' : '/login'} replace />;
}

function SignOut() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    const token = getToken();
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // The session is cleared locally even when the API is unreachable.
    } finally {
      if (getToken() === token) setToken(null);
      queryClient.clear();
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={logout} disabled={busy}>
      Log out
    </button>
  );
}

function Shell() {
  const token = useSyncExternalStore(subscribeToToken, getToken);

  return (
    <>
      <header className="app-header">
        <Link className="brand" to="/">
          AREA
        </Link>
        <nav aria-label="Main navigation">
          {token ? (
            <SignOut />
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </header>
      <main>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}

export default function App() {
  const token = useSyncExternalStore(subscribeToToken, getToken);
  const [session, setSession] = useState(() => ({ token, client: new QueryClient() }));
  if (session.token !== token) setSession({ token, client: new QueryClient() });

  return (
    <QueryClientProvider client={session.client}>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route element={<PublicLayout />}>
              <Route path="login" element={<AuthPage key="login" mode="login" />} />
              <Route path="register" element={<AuthPage key="register" mode="register" />} />
            </Route>
            <Route element={<PrivateLayout />}>
              <Route path="workflows" element={<WorkflowList />} />
              <Route path="workflows/new" element={<WorkflowBuilder />} />
              <Route path="workflows/:id" element={<WorkflowBuilder />} />
            </Route>
            <Route path="*" element={<h1>Page not found</h1>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
