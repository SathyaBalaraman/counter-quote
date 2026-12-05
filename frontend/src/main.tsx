import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Link, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { JobPage } from './pages/JobPage';
import { JobsPage } from './pages/JobsPage';
import { NewJobPage } from './pages/NewJobPage';
import './index.css';

function AppLayout() {
  const { pathname } = useLocation();
  return <>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="app-header">
          <div className="header-inner">
            <Link to="/" className="app-title"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 5h22v8H13v14H5Z" /></svg>Counter Quote</Link>
            {pathname !== '/' && pathname !== '/jobs/new' && <Link to="/jobs/new" className="button">+ Create job</Link>}
          </div>
        </header>
        <main id="main">
          <Outlet />
        </main>
  </>;
}

const router = createBrowserRouter([{ element: <AppLayout />, children: [
  { path: '/', element: <JobsPage /> },
  { path: '/jobs/new', element: <NewJobPage /> },
  { path: '/jobs/:id', element: <JobPage /> },
] }]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
