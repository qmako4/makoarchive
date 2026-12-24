// POST /api/admin/remove  { slug }
//      Takes the product out of src/data/items.ts and deletes its photos in one commit; Cloudflare then redeploys.
import { fail, GitHubError, json, removeProduct, type AdminEnv } from '../../../src/admin/server';
import { SLUG_RE } from '../../../src/admin/yupoo';

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const slug = body?.slug;
  if (typeof slug !== 'string' || !SLUG_RE.test(slug)) return fail('Bad product');
  try {
    return json({ ok: true, ...(await removeProduct(env, slug)) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (e instanceof GitHubError) return fail(msg, e.status === 409 ? 409 : 502);
    return fail(msg, /Couldn't find/.test(msg) ? 404 : 500);
  }
};
