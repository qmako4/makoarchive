// GET /api/admin/album?url=<yupoo album link>  →  an editable product draft.
import { fail, json, listSlugs, UA, type AdminEnv } from '../../../src/admin/server';
import { draftFromAlbum, normaliseAlbumUrl } from '../../../src/admin/yupoo';

export const onRequestGet: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const input = new URL(request.url).searchParams.get('url') ?? '';
  const albumUrl = normaliseAlbumUrl(input);
  if (!albumUrl) return fail('That doesn\'t look like a Yupoo album link. It should look like https://<seller>.x.yupoo.com/albums/123456…');

  const res = await fetch(albumUrl.toString(), { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' } });
  if (!res.ok) return fail(`Yupoo answered ${res.status}. Check the link opens in your browser.`, 502);
  const draft = draftFromAlbum(await res.text(), albumUrl);
  if (!draft.photos.length && !draft.rawTitle) return fail('Could not read this album. Is it a Yupoo album page?', 422);

  let slugs: string[] = [];
  let githubError = '';
  try {
    slugs = await listSlugs(env);
  } catch (e) {
    githubError = e instanceof Error ? e.message : String(e);
  }
  return json({ draft, existingSlugs: slugs, githubError });
};
