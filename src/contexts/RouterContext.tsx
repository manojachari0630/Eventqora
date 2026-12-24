import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { RoutePath } from '../types';

const VALID_ROUTES = new Set<RoutePath>([
  '/',
  '/about',
  '/services',
  '/packages',
  '/gallery',
  '/book',
  '/contact',
  '/login',
  '/register',
  '/forgot-password',
  '/dashboard',
  '/admin',
  '/admin/login',
  '/admin/dashboard',
]);

interface RouterState {
  path: RoutePath;
  query: URLSearchParams;
  navigate: (to: RoutePath, params?: Record<string, string | undefined>) => void;
}

const RouterContext = createContext<RouterState | undefined>(undefined);

function parseHash(): { path: RoutePath; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathnamePart, searchPart = ''] = raw.split('?');
  const cleanedRaw = pathnamePart.startsWith('/') ? pathnamePart : `/${pathnamePart}`;
  const cleaned = (cleanedRaw.length > 1 ? cleanedRaw.replace(/\/+$/, '') : cleanedRaw) as RoutePath;
  const path: RoutePath = VALID_ROUTES.has(cleaned) ? cleaned : '/';
  return { path, query: new URLSearchParams(searchPart) };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<{ path: RoutePath; query: URLSearchParams }>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((to: RoutePath, params?: Record<string, string | undefined>) => {
    const search = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== '') search.set(key, value);
      });
    }
    const qs = search.toString();
    const targetHash = `#${to}${qs ? `?${qs}` : ''}`;
    if (window.location.hash === targetHash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = targetHash;
  }, []);

  return (
    <RouterContext.Provider value={{ path: route.path, query: route.query, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
