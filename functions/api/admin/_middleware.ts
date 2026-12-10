// Every /api/admin/* route needs the admin session cookie, except signing in.
import { fail, isSignedIn, type AdminEnv } from '../../../src/admin/server';

export const onRequest: PagesFunction<AdminEnv> = async ({ request, env, next }) => {
  const path = new URL(request.url).pathname;
  if (!env.ADMIN_PASSWORD) return fail('The admin password has not been set up in Cloudflare yet (ADMIN_PASSWORD).', 503);
  if (path === '/api/admin/login' || path === '/api/admin/logout') return next();
  if (!(await isSignedIn(request, env))) return fail('Please sign in again.', 401);
  // Writes must be same-origin JSON/bytes from the admin page.
  if (request.method !== 'GET') {
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return fail('Wrong origin', 403);
  }
  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set('x-robots-tag', 'noindex');
  return out;
};
