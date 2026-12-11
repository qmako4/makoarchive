// GET  /api/admin/categories  → every product with its category (read from GitHub, so it is current)
// POST /api/admin/categories  { changes: [{ slug, category, subCategory }] }
//      Commits the new categories to src/data/items.ts; Cloudflare then redeploys the site.
import { fail, GitHubError, json, listCatalogue, saveCategories, type AdminEnv } from '../../../src/admin/server';
import { validateCategoryChanges, type CategoryChange } from '../../../src/admin/yupoo';

const failFrom = (e: unknown) =>
  fail(e instanceof Error ? e.message : String(e), e instanceof GitHubError ? (e.status === 409 ? 409 : 502) : 500);

export const onRequestGet: PagesFunction<AdminEnv> = async ({ env }) => {
  try {
    return json({ products: await listCatalogue(env) });
  } catch (e) {
    return failFrom(e);
  }
};

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const body = (await request.json().catch(() => null)) as { changes?: CategoryChange[] } | null;
  const problem = validateCategoryChanges(body?.changes);
  if (problem) return fail(problem);
  const changes = body!.changes!.map((c) => ({ slug: c.slug, category: c.category, subCategory: c.subCategory.trim() }));
  try {
    return json({ ok: true, ...(await saveCategories(env, changes)) });
  } catch (e) {
    return failFrom(e);
  }
};
