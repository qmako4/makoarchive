import { useCallback, useEffect, useState } from 'react';

/** 'catalog' is the home page (kept for compatibility); 'browse' is the full catalogue tab. */
export type Route =
  | { name: 'catalog' }
  | { name: 'browse' }
  | { name: 'reviews' }
  | { name: 'favorites' }
  | { name: 'item'; slug: string };

export type RouteName = Route['name'];

function parse(pathname: string): Route {
  const m = pathname.match(/^\/item\/([^/]+)\/?$/);
  if (m) return { name: 'item', slug: decodeURIComponent(m[1]) };
  if (/^\/catalog\/?$/.test(pathname)) return { name: 'browse' };
  if (/^\/reviews\/?$/.test(pathname)) return { name: 'reviews' };
  if (/^\/favorites\/?$/.test(pathname)) return { name: 'favorites' };
  return { name: 'catalog' };
}

/** Number of in-app history entries pushed this session (so Back stays inside the app). */
let pushed = 0;

export const itemPath = (slug: string) => `/item/${encodeURIComponent(slug)}`;

/** Minimal History-API router (Cloudflare Pages serves index.html for all paths via public/_redirects). */
export function useRouter() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(parse(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path === window.location.pathname) return;
    window.history.pushState({ ma: true }, '', path);
    pushed += 1;
    setRoute(parse(path));
  }, []);

  const back = useCallback(() => {
    // Go back in history if we came from inside the app, otherwise push the catalog.
    if (pushed > 0 && window.history.state?.ma) {
      pushed -= 1;
      window.history.back();
    } else {
      window.history.pushState({ ma: true }, '', '/');
      setRoute({ name: 'catalog' });
      window.scrollTo(0, 0);
    }
  }, []);

  return { route, navigate, back };
}
