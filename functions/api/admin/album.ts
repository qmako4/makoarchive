// GET /api/admin/album?url=<Yupoo album, or Taobao / Weidian / 1688 listing>  →  an editable product draft.
import { fail, json, listSlugs, UA, type AdminEnv } from '../../../src/admin/server';
import { draftFromAlbum, normaliseAlbumUrl, type AlbumDraft } from '../../../src/admin/yupoo';
import { draftFromMarket, normaliseMarketUrl, parseMarketPage, shortLinkIn } from '../../../src/admin/marketplace';

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

export const onRequestGet: PagesFunction<AdminEnv> = async ({ request, env }) => {
  const input = new URL(request.url).searchParams.get('url') ?? '';
  let draft: AlbumDraft;
  let note = '';

  const albumUrl = normaliseAlbumUrl(input);
  let market = albumUrl ? null : normaliseMarketUrl(input);
  // Links shared from the Taobao / Weidian apps are short links: open them to find the listing.
  const short = albumUrl || market ? null : shortLinkIn(input);
  if (short) {
    try {
      const res = await fetch(short, { headers: { 'user-agent': MOBILE_UA }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
      const body = await res.text();
      market = normaliseMarketUrl(res.url) ?? normaliseMarketUrl(body.match(/https?:\/\/[^\s"'<>]*(?:taobao\.com|tmall\.com|weidian\.com|1688\.com)[^\s"'<>]*/)?.[0] ?? '');
    } catch {
      market = null;
    }
    if (!market) return fail('Couldn’t open that share link. Open it on your phone, then copy the full product link from the browser.');
  }
  if (albumUrl) {
    const res = await fetch(albumUrl.toString(), { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' } });
    if (!res.ok) return fail(`Yupoo answered ${res.status}. Check the link opens in your browser.`, 502);
    draft = draftFromAlbum(await res.text(), albumUrl);
    if (!draft.photos.length && !draft.rawTitle) return fail('Could not read this album. Is it a Yupoo album page?', 422);
  } else if (market) {
    let page: ReturnType<typeof parseMarketPage> | null = null;
    try {
      const res = await fetch(market.url, {
        headers: { 'user-agent': MOBILE_UA, 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) page = parseMarketPage(await res.text());
    } catch {
      page = null;
    }
    draft = draftFromMarket(market, page);
    const name = { taobao: 'Taobao', weidian: 'Weidian', '1688': '1688' }[market.market];
    if (!page || page.blocked || (!page.title && !page.images.length))
      note = `${name} didn't let the server read this listing, so the source link is filled in and the rest is up to you: type the title and price, and add photos from your phone (screenshots of the listing work).`;
    else if (!page.images.length) note = `Got the details from ${name}, but no photos. Add photos from your phone.`;
    else note = `Read from ${name}. Check the title (it may be in Chinese) and the price.`;
  } else {
    return fail('Paste a Yupoo album link, or a Taobao, Weidian or 1688 product link.');
  }

  let slugs: string[] = [];
  let githubError = '';
  try {
    slugs = await listSlugs(env);
  } catch (e) {
    githubError = e instanceof Error ? e.message : String(e);
  }
  return json({ draft, note, existingSlugs: slugs, githubError });
};
