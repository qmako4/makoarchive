// POST /api/admin/publish  { item, photos: [{ name, qcSha, whiteSha? }], useWhite, keepQc }
// Commits the photos and the new catalogue entry to GitHub; Cloudflare then redeploys the site.
import { fail, GitHubError, json, publishItem, type AdminEnv, type PublishPhoto } from '../../../src/admin/server';
import { validateItem, type PublishItem } from '../../../src/admin/yupoo';

const SHA = /^[0-9a-f]{40}$/;
const NAME = /^\d{2,3}\.jpg$/;

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const body = (await request.json().catch(() => null)) as { item?: PublishItem; photos?: PublishPhoto[]; useWhite?: boolean; keepQc?: boolean } | null;
  if (!body) return fail('Bad request');
  const problem = validateItem(body.item);
  if (problem) return fail(problem);
  const photos = body.photos;
  if (!Array.isArray(photos) || !photos.length || photos.length > 40) return fail('Pick at least one photo');
  const names = new Set<string>();
  for (const p of photos) {
    if (
      !p ||
      !NAME.test(p.name) ||
      !SHA.test(p.qcSha) ||
      (p.whiteSha !== undefined && !SHA.test(p.whiteSha)) ||
      (p.variantOnly !== undefined && typeof p.variantOnly !== 'boolean') ||
      names.has(p.name)
    )
      return fail('Bad photo list');
    names.add(p.name);
  }
  if (!photos.some((p) => !p.variantOnly)) return fail('Pick at least one photo');
  const item = body.item!;
  if (item.variants?.some((v) => v.photo && !names.has(v.photo))) return fail('A variant points at a missing photo');
  const clean: PublishItem = {
    ...item,
    title: item.title.trim(),
    subCategory: item.subCategory.trim() || 'New in',
    sourceUrl: item.sourceUrl.trim(),
    sizes: item.sizes.map((s) => s.trim()).filter(Boolean),
    notes: item.notes.map((s) => s.trim()).filter(Boolean),
    variants: (item.variants ?? []).map((v) => ({ name: v.name.trim(), photo: v.photo })).filter((v) => v.name),
  };
  try {
    const out = await publishItem(env, clean, photos, body.useWhite !== false, body.keepQc !== false);
    return json({ ok: true, ...out, itemPath: `/item/${clean.slug}` });
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), e instanceof GitHubError ? (e.status === 409 ? 409 : 502) : 500);
  }
};
