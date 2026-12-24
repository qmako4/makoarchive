/**
 * Yupoo album parsing and catalogue-entry writing, shared by the admin page (browser)
 * and the Cloudflare Pages Functions under functions/api/admin/.
 * Pure string code: no DOM, no Node APIs. Same rules as scripts/import-yupoo.mjs.
 */

import { CATEGORY_IDS, categoryDefaults, guessCategory, type CategoryId } from '../config/categories';
import { variantsFromText, type DraftVariant } from './variants';

export { CATEGORY_IDS, categoryDefaults, guessCategory };
export const TIER_IDS = ['BUDGET', 'STANDARD', 'TOP'] as const;
export const USD_TO_CNY = 7.2;

export type CategoryIdStr = CategoryId;
export type TierStr = (typeof TIER_IDS)[number];

export interface AlbumPhoto {
  id: string;
  original: string;
  big: string;
}

export interface AlbumDraft {
  albumUrl: string;
  referer: string;
  rawTitle: string;
  description: string;
  title: string;
  slug: string;
  category: CategoryIdStr;
  subCategory: string;
  tier: TierStr;
  priceCny: number;
  weightGrams: number;
  sizes: string[];
  sourceUrl: string;
  notes: string[];
  photos: AlbumPhoto[];
  /** Colourways / styles found for this product (may be empty). */
  variants?: DraftVariant[];
}

/** What the admin page sends to /api/admin/publish. */
export interface PublishItem {
  albumUrl: string;
  title: string;
  slug: string;
  category: CategoryIdStr;
  subCategory: string;
  tier: TierStr;
  priceCny: number;
  weightGrams: number;
  sizes: string[];
  sourceUrl: string;
  notes: string[];
  /** Colourways / styles; photo is the file name (01.jpg) of one of the published photos. */
  variants?: PublishVariant[];
}

export interface PublishVariant {
  name: string;
  photo?: string;
}

// ---------- helpers ----------
export const decode = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

const pick = (html: string, re: RegExp) => html.match(re)?.[1] ?? '';
const abs = (u: string) => (u.startsWith('//') ? `https:${u}` : u);

/** Only Yupoo album pages are accepted. Returns the normalised URL or null. */
export function normaliseAlbumUrl(input: string): URL | null {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!/(^|\.)yupoo\.com$/i.test(u.hostname)) return null;
    if (!/\/albums\/\d+/.test(u.pathname)) return null;
    u.protocol = 'https:';
    return u;
  } catch {
    return null;
  }
}

/** Only Yupoo photo hosts may be proxied. */
export const isYupooPhotoUrl = (u: string) => {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && /(^|\.)yupoo\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
};

// ---------- parse ----------
export function parseAlbum(html: string) {
  const rawTitle = decode(
    pick(html, /class="[^"]*showalbumheader__gallerytitle[^"]*"[^>]*>([\s\S]*?)<\/span>/) ||
      pick(html, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/) ||
      pick(html, /<title>([\s\S]*?)<\/title>/),
  );
  const descHtml = pick(html, /class="[^"]*showalbumheader__gallerysubtitle[^"]*"[^>]*>([\s\S]*?)<\/div>/);
  const description = decode(descHtml);

  const photos: AlbumPhoto[] = [];
  const seen = new Set<string>();
  for (const tag of html.match(/<img\b[^>]*>/g) ?? []) {
    const origin = pick(tag, /data-origin-src="([^"]+)"/);
    const dataPath = pick(tag, /data-path="([^"]+)"/);
    const src = origin || (dataPath ? `//photo.yupoo.com${dataPath}` : '');
    if (!src || !/photo\.yupoo\.com/.test(src)) continue;
    const id = src.split('/').slice(-2, -1)[0];
    if (seen.has(id)) continue;
    seen.add(id);
    const dataSrc = pick(tag, /data-src="([^"]+)"/);
    const ext = (src.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const big = /\/big\.\w+$/.test(dataSrc)
      ? abs(dataSrc)
      : abs(src).replace(/\/[^/]+$/, `/big.${ext === 'jpg' ? 'jpeg' : ext}`);
    photos.push({ id, original: abs(src), big });
  }
  // The album cover is the seller's chosen main shot: put it first so it becomes the thumbnail.
  const coverSrc = pick(html, /showalbumheader__gallerycover[\s\S]*?<img[^>]*?src="([^"]+)"/);
  const coverId = coverSrc.split('/').slice(-2, -1)[0];
  const ci = photos.findIndex((p) => p.id === coverId);
  if (ci > 0) photos.unshift(...photos.splice(ci, 1));
  return { rawTitle, description, descHtml, photos };
}

export function findSourceUrl(text: string) {
  const urls = (text.match(/https?:\/\/[^\s"'<>]+/g) ?? []).map((u) => u.replace(/[),.，。]+$/, ''));
  const isMarket = (u: string) =>
    /(weidian\.com|taobao\.com|tmall\.com|1688\.com)/.test(u) &&
    !/(kakobuy|sugargoo|hipobuy|oopbuy|cnfans|superbuy|allchinabuy|cssbuy|mulebuy|acbuy)/.test(u);
  const originalLine = text.split('\n').find((l) => /original\s*link|原链接|原始链接/i.test(l));
  const fromOriginal = originalLine?.match(/https?:\/\/[^\s"'<>]+/)?.[0];
  if (fromOriginal && isMarket(fromOriginal)) return fromOriginal;
  const direct = urls.find(isMarket);
  if (direct) return direct;
  for (const u of urls) {
    let decoded = u;
    try {
      decoded = decodeURIComponent(u);
    } catch {
      /* keep as is */
    }
    const inner = decoded.match(
      /https?:\/\/[^\s&"']*(weidian\.com|taobao\.com|1688\.com)[^\s&"']*(?:[?&]itemI[Dd]=\d+|[?&]id=\d+)?/,
    );
    if (inner) return inner[0];
  }
  const wid = urls.map((u) => u.match(/weidian\/(\d{6,})/)).find(Boolean);
  if (wid) return `https://weidian.com/item.html?itemID=${wid[1]}`;
  return '';
}

export function cleanTitle(raw: string) {
  return raw
    .replace(/[　-〿㐀-鿿＀-￯]+/g, ' ')
    .replace(/^\s*\d+\s*[~\-–]\s*\d+\s*\$|^\s*\d+\s*\$/, '')
    .replace(/\|\s*\d+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function guessPriceCny(raw: string) {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*(?:[~\-–]\s*\d+(?:\.\d+)?)?\s*\$/) || raw.match(/\$\s*(\d+(?:\.\d+)?)/);
  if (m) return Math.round(Number(m[1]) * USD_TO_CNY);
  const y = raw.match(/[¥￥]\s*(\d+)/) || raw.match(/(\d+)\s*(?:元|rmb|cny)/i);
  return y ? Number(y[1]) : 0;
}

export function guessSizes(text: string) {
  const eu = [...text.matchAll(/(\d{2}(?:\.5)?)\s*[=＝]\s*us\s*\d/gi)].map((m) => m[1]);
  if (eu.length) return [...new Set(eu)];
  const letters = text.match(/\b(XS|S|M|L|XL|XXL|2XL|3XL)\b/g);
  return letters ? [...new Set(letters)] : [];
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || `product-${Date.now()}`;

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

/** Builds the editable draft the admin page shows. */
export function draftFromAlbum(html: string, albumUrl: URL): AlbumDraft {
  const album = parseAlbum(html);
  const title = cleanTitle(album.rawTitle) || 'New product';
  const hrefs = album.descHtml.match(/href="([^"]+)"/g)?.map((h) => h.slice(6, -1)).join('\n') ?? '';
  const category = guessCategory(`${album.rawTitle} ${album.description}`);
  const sizes = guessSizes(album.description);
  const defaults = categoryDefaults(category);
  const sizeLine = album.description.split('\n').find((l) => /size|尺码/i.test(l));
  return {
    albumUrl: albumUrl.toString(),
    referer: `${albumUrl.origin}/`,
    rawTitle: album.rawTitle,
    description: album.description,
    title,
    slug: slugify(title),
    category,
    subCategory: defaults.subCategory,
    tier: 'STANDARD',
    priceCny: guessPriceCny(album.rawTitle),
    weightGrams: defaults.weightGrams,
    sizes: sizes.length ? sizes : defaults.sizes,
    sourceUrl: findSourceUrl(`${album.description}\n${hrefs}`),
    notes: sizeLine ? [sizeLine.trim()] : [],
    photos: album.photos,
    variants: variantsFromText(album.description),
  };
}

// ---------- writing src/data/items.ts ----------
const q = (s: string | number) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')}'`;

export const existingSlugs = (itemsSrc: string) => [...itemsSrc.matchAll(/slug: '([^']+)'/g)].map((m) => m[1]);

export function nextId(itemsSrc: string) {
  const ids = [...itemsSrc.matchAll(/id: 'ma-(\d+)'/g)].map((m) => Number(m[1]));
  return `ma-${String((ids.length ? Math.max(...ids) : 0) + 1).padStart(3, '0')}`;
}

/** variantImages: the image URL for each of item.variants (same order), '' when it has none. */
export function buildEntry(item: PublishItem, id: string, images: string[], qcImages: string[], variantImages: string[] = []) {
  const thumb = images[0] ?? qcImages[0] ?? '';
  const variants = (item.variants ?? []).filter((v) => v.name.trim());
  const variantsSrc = variants.length
    ? `[\n${variants.map((v, i) => `      { name: ${q(v.name.trim())}, image: ${q(variantImages[i] || thumb)} },`).join('\n')}\n    ]`
    : `[{ name: 'Default', image: ${q(thumb)} }]`;
  return `  // Added from the admin page: ${item.albumUrl.replace(/\r?\n/g, ' ')}
  {
    id: ${q(id)},
    slug: ${q(item.slug)},
    title: ${q(item.title)},
    category: ${q(item.category)},
    subCategory: ${q(item.subCategory)},
    priceCny: ${Math.max(0, Math.round(item.priceCny))},
    weightGrams: ${Math.max(0, Math.round(item.weightGrams))},
    tier: ${q(item.tier)},
    images: [
${images.map((s) => `      ${q(s)},`).join('\n')}
    ],
    variants: ${variantsSrc},
    sizes: [${item.sizes.map(q).join(', ')}],
    qcImages: [
${qcImages.map((s) => `      ${q(s)},`).join('\n')}
    ],
    sourceUrl: ${q(item.sourceUrl)},
    notes: [${item.notes.map(q).join(', ')}],
    clicks: 0,
  },
`;
}

// ---------- moving existing products between categories ----------
export interface ListedProduct {
  slug: string;
  title: string;
  category: string;
  subCategory: string;
  thumb: string;
}

const unq = (s: string) => s.replace(/\\(.)/g, '$1');
const STR = `'((?:[^'\\\\\\n]|\\\\.)*)'`;
const field = (block: string, name: string) => block.match(new RegExp(`\\n    ${name}: ${STR}`))?.[1];

/** The text of each product entry in src/data/items.ts (from its `  {` line to its `  },` line). */
function entryBlocks(itemsSrc: string) {
  const out: { start: number; end: number; text: string }[] = [];
  const re = /\n  \{\n[\s\S]*?\n  \},?\n/g;
  for (let m = re.exec(itemsSrc); m; m = re.exec(itemsSrc)) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  return out;
}

/** Every product in src/data/items.ts with its category, for the admin's category list. */
export function listProducts(itemsSrc: string): ListedProduct[] {
  return entryBlocks(itemsSrc).flatMap(({ text }) => {
    const slug = field(text, 'slug');
    const category = field(text, 'category');
    if (!slug || !category) return [];
    const thumb = text.match(new RegExp(`\\n    images: \\[\\s*${STR}`))?.[1] ?? '';
    return [{ slug, title: unq(field(text, 'title') ?? slug), category, subCategory: unq(field(text, 'subCategory') ?? ''), thumb: unq(thumb) }];
  });
}

export interface CategoryChange {
  slug: string;
  category: string;
  subCategory: string;
}

export function validateCategoryChanges(x: unknown): string | null {
  if (!Array.isArray(x) || !x.length || x.length > 200) return 'Nothing to save';
  for (const c of x as Partial<CategoryChange>[]) {
    if (!c || typeof c.slug !== 'string' || !SLUG_RE.test(c.slug)) return 'Bad product';
    if (!CATEGORY_IDS.includes(c.category as CategoryIdStr)) return 'Unknown category';
    if (typeof c.subCategory !== 'string' || c.subCategory.length > 80) return 'Bad sub-category';
  }
  return null;
}

/** Sets the category and sub-category of products in src/data/items.ts. Throws if a product isn't found. */
export function applyCategoryChanges(itemsSrc: string, changes: CategoryChange[]) {
  let src = itemsSrc;
  for (const c of changes) {
    const block = entryBlocks(src).find((b) => field(b.text, 'slug') === c.slug);
    if (!block) throw new Error(`Couldn't find "${c.slug}" in the catalogue. Reload and try again.`);
    const sub = c.subCategory.trim() || categoryDefaults(c.category).subCategory;
    let text = block.text.replace(new RegExp(`(\\n    category: )${STR}`), (_, k: string) => `${k}${q(c.category)}`);
    text = new RegExp(`\\n    subCategory: ${STR}`).test(text)
      ? text.replace(new RegExp(`(\\n    subCategory: )${STR}`), (_, k: string) => `${k}${q(sub)}`)
      : text.replace(/(\n    category: '[^'\n]*',)/, `$1\n    subCategory: ${q(sub)},`);
    if (field(text, 'category') !== c.category) throw new Error(`Couldn't change the category of "${c.slug}".`);
    src = src.slice(0, block.start) + text + src.slice(block.end);
  }
  return src;
}

/** Takes one product out of the ITEMS list, with the comment lines above it. Throws if it isn't there. */
export function removeEntry(itemsSrc: string, slug: string) {
  const block = entryBlocks(itemsSrc).find((b) => field(b.text, 'slug') === slug);
  if (!block) throw new Error(`Couldn't find "${slug}" in the catalogue. Reload and try again.`);
  let start = block.start + 1; // keep the newline before the entry
  // Also drop the comment lines right above it ("// Imported from …").
  for (let c = itemsSrc.slice(0, start).match(/\n  \/\/[^\n]*\n$/); c; c = itemsSrc.slice(0, start).match(/\n  \/\/[^\n]*\n$/))
    start -= c[0].length - 1;
  const out = itemsSrc.slice(0, start) + itemsSrc.slice(block.end);
  if (existingSlugs(out).includes(slug)) throw new Error(`Couldn't remove "${slug}".`);
  return out;
}

/** Inserts an entry at the end of the ITEMS list. Throws if the file layout is unexpected. */
export function insertEntry(itemsSrc: string, entry: string) {
  const marker = /\n\];\s*\n\s*export const getItemBySlug/;
  if (!marker.test(itemsSrc)) throw new Error('Could not find the end of the ITEMS list in src/data/items.ts');
  return itemsSrc.replace(marker, (m) => `\n${entry}${m.slice(1)}`);
}

/** Server-side check of what the page sends. Returns an error message, or null when it is fine. */
export function validateItem(x: unknown): string | null {
  const i = x as Partial<PublishItem>;
  if (!i || typeof i !== 'object') return 'Missing product';
  const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
  if (!str(i.title, 200) || !i.title!.trim()) return 'Title is required';
  if (!str(i.slug, 80) || !SLUG_RE.test(i.slug!)) return 'The link name may only use a-z, 0-9 and dashes';
  if (!CATEGORY_IDS.includes(i.category as CategoryIdStr)) return 'Unknown category';
  if (!TIER_IDS.includes(i.tier as TierStr)) return 'Unknown tier';
  if (!str(i.subCategory, 80)) return 'Bad sub-category';
  if (typeof i.priceCny !== 'number' || !Number.isFinite(i.priceCny) || i.priceCny < 0 || i.priceCny > 1e6) return 'Bad price';
  if (typeof i.weightGrams !== 'number' || !Number.isFinite(i.weightGrams) || i.weightGrams < 0 || i.weightGrams > 1e5)
    return 'Bad weight';
  if (!Array.isArray(i.sizes) || i.sizes.length > 60 || !i.sizes.every((s) => str(s, 40))) return 'Bad sizes';
  if (!Array.isArray(i.notes) || i.notes.length > 20 || !i.notes.every((s) => str(s, 500))) return 'Bad notes';
  if (!str(i.sourceUrl, 500) || (i.sourceUrl && !/^https?:\/\//.test(i.sourceUrl))) return 'The source link must start with https://';
  if (!str(i.albumUrl, 500)) return 'Bad album link';
  if (i.variants !== undefined) {
    if (!Array.isArray(i.variants) || i.variants.length > 40) return 'Too many variants';
    for (const v of i.variants)
      if (!v || !str(v.name, 80) || (v.photo !== undefined && !(typeof v.photo === 'string' && /^\d{2,3}\.jpg$/.test(v.photo))))
        return 'Bad variant';
  }
  return null;
}

// ---------- find a listing's Yupoo album ----------
/**
 * Seller Yupoo stores to search when a Taobao / Weidian / 1688 link is pasted. The listing itself often
 * only shows stock pictures, while the seller's Yupoo album (which names the same listing in its
 * description) has the real photos on the green cloth. Accepts "name", "name.x.yupoo.com" or a full URL.
 */
export const DEFAULT_YUPOO_STORES = ['woodtableguy888'];

export function yupooStoreName(input: string): string | null {
  const t = input.trim().toLowerCase();
  const m = t.match(/^(?:https?:\/\/)?([a-z0-9][a-z0-9-]{1,62})(?:\.x\.yupoo\.com)?\/?(?:[/?#].*)?$/);
  return m ? m[1] : null;
}

/** Stores named in a comma or space separated list (the YUPOO_STORES setting), else the default. */
export function yupooStores(list: string | undefined): string[] {
  const names = (list ?? '').split(/[\s,]+/).map(yupooStoreName).filter((s): s is string => !!s);
  return [...new Set(names.length ? names : DEFAULT_YUPOO_STORES)].slice(0, 8);
}

export interface YupooMatch {
  albumUrl: string;
  store: string;
  title: string;
  cover: string;
  photoCount: number;
}

/** The albums on a Yupoo search results page (search/album?q=...). */
export function parseSearchResults(html: string, store: string): YupooMatch[] {
  const out: YupooMatch[] = [];
  const seen = new Set<string>();
  for (const block of html.split(/<a\b(?=[^>]*class="album__main")/).slice(1)) {
    const id = pick(block, /href="\/albums\/(\d+)/);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const cover = pick(block, /<img[^>]*?\ssrc="([^"]+)"/);
    out.push({
      albumUrl: `https://${store}.x.yupoo.com/albums/${id}?uid=1`,
      store,
      title: decode(pick(block, /class="[^"]*album__title[^"]*"[^>]*>([\s\S]*?)<\/div>/) || pick(block, /title="([^"]*)"/)),
      cover: /photo\.yupoo\.com/.test(cover) ? abs(cover) : '',
      photoCount: Number(pick(block, /album__photonumber[^>]*>\s*(\d+)/)) || 0,
    });
  }
  return out;
}
