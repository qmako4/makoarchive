import { clearCookie, fail, json, makeSessionCookie, safeEqual, type AdminEnv } from '../../../src/admin/server';

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail('Wrong origin', 403);
  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || !(await safeEqual(password, env.ADMIN_PASSWORD!))) {
    await new Promise((r) => setTimeout(r, 1200)); // slow down guessing
    return json({ error: 'Wrong password' }, 401, { 'set-cookie': clearCookie });
  }
  return json({ ok: true }, 200, { 'set-cookie': await makeSessionCookie(env) });
};
