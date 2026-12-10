// GET /api/admin/photo?big=<url>&original=<url>&ref=<album origin>
// Yupoo refuses photo downloads without a Referer, so the page loads them through here (also Taobao/Weidian CDNs).
import { fail, UA, type AdminEnv } from '../../../src/admin/server';
import { isYupooPhotoUrl } from '../../../src/admin/yupoo';
import { isMarketPhotoUrl } from '../../../src/admin/marketplace';

export const onRequestGet: PagesFunction<AdminEnv> = async ({ request }) => {
  const q = new URL(request.url).searchParams;
  const urls = [q.get('big'), q.get('original')].filter((u): u is string => !!u && (isYupooPhotoUrl(u) || isMarketPhotoUrl(u)));
  const ref = q.get('ref') ?? '';
  let referer = 'https://x.yupoo.com/';
  try {
    const r = new URL(ref);
    if (/(^|\.)yupoo\.com$/i.test(r.hostname)) referer = `${r.origin}/`;
  } catch {
    /* default */
  }
  if (!urls.length) return fail('Not a supported photo link');
  for (const url of urls) {
    const res = await fetch(url, { headers: { 'user-agent': UA, ...(isYupooPhotoUrl(url) ? { referer } : {}) } });
    const type = res.headers.get('content-type') ?? '';
    if (res.ok && type.startsWith('image/'))
      return new Response(res.body, { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600' } });
  }
  return fail('The site would not send this photo', 502);
};
