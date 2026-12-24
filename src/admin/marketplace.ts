/**
 * Taobao / Tmall / Weidian / 1688 product links for the admin page.
 * These sites often block servers or ask for a login, so reading the page is best effort:
 * the draft always gets the clean source link, and the title, price and photos are filled
 * in when the page gives them. Otherwise the admin types them and adds photos from the phone.
 */
import { categoryDefaults, decode, guessCategory, slugify, type AlbumDraft, type AlbumPhoto } from './yupoo';
import { skusFromPage } from './variants';

export type Market = 'taobao' | 'weidian' | '1688';

/** Recognises a marketplace link (also inside agent links) and returns the canonical listing URL. */
export function normaliseMarketUrl(input: string): { market: Market; id: string; url: string } | null {
  let text = input.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    /* keep as typed */
  }
  let u: URL;
  try {
    u = new URL(text.match(/https?:\/\/\S+/)?.[0] ?? text);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const all = text;
  if (/(^|\.)(taobao|tmall)\.com$/.test(host) || /taobao\.com|tmall\.com/.test(all)) {
    const id = u.searchParams.get('id') ?? all.match(/[?&]id=(\d{6,})/)?.[1];
    if (id && /^\d+$/.test(id)) return { market: 'taobao', id, url: `https://item.taobao.com/item.htm?id=${id}` };
  }
  if (/(^|\.)weidian\.com$/.test(host) || /weidian/.test(all)) {
    const id =
      u.searchParams.get('itemID') ?? u.searchParams.get('itemId') ?? all.match(/itemI[dD]=(\d{6,})/)?.[1] ?? all.match(/weidian\/(\d{6,})/)?.[1];
    if (id && /^\d+$/.test(id)) return { market: 'weidian', id, url: `https://weidian.com/item.html?itemID=${id}` };
  }
  if (/(^|\.)1688\.com$/.test(host) || /1688\.com/.test(all)) {
    const id = all.match(/offer\/(\d{6,})/)?.[1] ?? u.searchParams.get('offerId');
    if (id && /^\d+$/.test(id)) return { market: '1688', id, url: `https://detail.1688.com/offer/${id}.html` };
  }
  return null;
}

/** App share links (m.tb.cn/h.xxx, k.youshop10.com/xxx, qr.1688.com/xxx) that must be opened to find the listing. */
export function shortLinkIn(input: string): string | null {
  const m = input.match(/https?:\/\/(?:m\.tb\.cn|e\.tb\.cn|s\.tb\.cn|tb\.cn|k\.youshop10\.com|youshop10\.com|vdian\.com|qr\.1688\.com)\/[^\s"'<>，。]+/i);
  return m ? m[0] : null;
}

/** Photo hosts these sites use; only these may go through the photo proxy. */
export const isMarketPhotoUrl = (u: string) => {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && /(^|\.)(alicdn\.com|geilicdn\.com|weidian\.com|tbcdn\.cn)$/i.test(url.hostname);
  } catch {
    return false;
  }
};

const pick = (html: string, re: RegExp) => html.match(re)?.[1] ?? '';
const abs = (u: string) => (u.startsWith('//') ? `https:${u}` : u.replace(/^http:/, 'https:'));

/** Pulls whatever it can from a listing page. Empty fields mean "not found". */
export function parseMarketPage(html: string) {
  const blocked = /login\.taobao\.com|login\.tmall\.com|x5sec|punish|captcha|baxia|请登录|登录/.test(html.slice(0, 20000)) && !/og:title/.test(html);
  const title = decode(
    pick(html, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/) ||
      pick(html, /"itemTitle"\s*:\s*"([^"]+)"/) ||
      pick(html, /"title"\s*:\s*"([^"]{4,200})"/) ||
      pick(html, /<title>([\s\S]*?)<\/title>/),
  )
    .replace(/[-–|_]\s*(淘宝网|天猫|tmall\.com|taobao|微店|阿里巴巴|1688\.com).*$/i, '')
    .trim();
  const priceStr =
    pick(html, /"(?:price|itemPrice|lowPrice|salePrice)"\s*:\s*"?(\d+(?:\.\d+)?)/) || pick(html, /[¥￥]\s*(\d+(?:\.\d+)?)/);
  const imgs = new Set<string>();
  const clean = (u: string) => abs(u).replace(/(\.(?:jpe?g|png|webp))_[^/]*$/i, '$1').replace(/\?.*$/, '');
  const og = pick(html, /<meta[^>]+property="og:image"[^>]+content="([^"]*)"/);
  if (og) imgs.add(clean(og));
  for (const m of html.matchAll(/((?:https?:)?\/\/(?:[a-z0-9-]+\.)*(?:alicdn\.com|geilicdn\.com)\/[^"'\s\\)]+?\.(?:jpe?g|png|webp))/gi)) {
    const src = clean(m[1]);
    if (/(avatar|icon|logo|sprite|tps-\d+-\d+)/i.test(src)) continue;
    imgs.add(src);
    if (imgs.size >= 20) break;
  }
  const skus = blocked ? { variants: [], sizes: [] } : skusFromPage(html);
  return {
    blocked: blocked && !title,
    title: blocked ? '' : title,
    priceCny: priceStr ? Math.round(Number(priceStr)) : 0,
    images: [...imgs],
    variants: skus.variants,
    sizes: skus.sizes,
  };
}

export function draftFromMarket(link: { market: Market; url: string }, page: ReturnType<typeof parseMarketPage> | null): AlbumDraft {
  const title = page?.title ?? '';
  const category = guessCategory(title);
  const defaults = categoryDefaults(category);
  const photos: AlbumPhoto[] = (page?.images ?? []).map((src, i) => ({ id: `m${i}`, original: src, big: src }));
  return {
    albumUrl: link.url,
    referer: '',
    rawTitle: title,
    description: '',
    title,
    slug: title ? slugify(title) : '',
    category,
    subCategory: defaults.subCategory,
    tier: 'STANDARD',
    priceCny: page?.priceCny ?? 0,
    weightGrams: defaults.weightGrams,
    sizes: page?.sizes.length ? page.sizes : defaults.sizes,
    sourceUrl: link.url,
    notes: [],
    photos,
    variants: page?.variants ?? [],
  };
}
