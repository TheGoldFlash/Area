import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes } from 'react-router';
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
    <button className="secondary-button" type="button" onClick={logout} disabled={busy}>
      {busy ? 'Logging out…' : 'Log out'}
    </button>
  );
}

function Shell() {
  const token = useSyncExternalStore(subscribeToToken, getToken);

  return (
    <>
      <header className="app-header">
        <Link className="brand" to="/">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <span>AREA</span>
        </Link>
        <nav aria-label="Main navigation">
          {token ? (
            <>
              <NavLink className="nav-link" to="/workflows">
                Workflows
              </NavLink>
              <SignOut />
            </>
          ) : (
            <>
              <NavLink className="secondary-button auth-nav" to="/login">
                Log in
              </NavLink>
              <NavLink className="primary-button auth-nav" to="/register">
                Create account
              </NavLink>
            </>
          )}
        </nav>
      </header>
      <main>
        <Suspense
          fallback={
            <p className="page-status" role="status">
              Loading…
            </p>
          }
        >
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
            <Route
              path="*"
              element={
                <section className="status-page">
                  <h1>Page not found</h1>
                  <Link className="primary-button" to="/">
                    Back to AREA
                  </Link>
                </section>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
