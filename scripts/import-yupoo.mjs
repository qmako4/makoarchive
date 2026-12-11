#!/usr/bin/env node
/**
 * Import a product from a Yupoo album.
 *
 *   npm run import -- "<yupoo album url>"
 *   npm run import -- "<yupoo album url>" --title "Denim Tears AF1" --tier TOP --category shoes
 *
 * What it does:
 *   1. Reads the album page: title, description, Weidian / Taobao / 1688 link, size chart, photos.
 *   2. Downloads the photos into public/products/<slug>/ (01.jpg, 02.jpg, ...).
 *   3. Adds a DRAFT entry at the end of src/data/items.ts for you to check
 *      (price, tier, category, title, which photos to keep).
 *
 * Yupoo blocks photo downloads without a Referer header, so the script sends one.
 * Options: --skip 2-8 drops photos by number (e.g. the seller's "how to order" picture or a bonus item).
 *          --no-white keeps the green backgrounds for the product shots.
 * Close-ups whose product runs off the edge of the photo are kept as QC photos only, since they
 * look chopped off on white. To redo the white shots of a product: npm run rewhite -- <slug>
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { whiteBackground } from './white-background.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITEMS_FILE = path.join(ROOT, 'src/data/items.ts');
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const USD_TO_CNY = 7.2;
// Same list and guesses as src/config/categories.ts (kept here so this runs without TypeScript).
// [id, guess, sub-category, grams, sizes]
const SHOE = ['40', '41', '42', '43', '44'];
const CLOTH = ['S', 'M', 'L', 'XL'];
const ONE = ['One size'];
const CATEGORY_LIST = [
  ['slides', /(slide|sandal|slipper|foam runner|拖鞋|凉鞋)/, 'Slides', 900, SHOE],
  ['boots', /(\bboots?\b|靴)/, 'Boots', 1800, SHOE],
  ['running', /(running|runner|hoka|gel-|kayano|nimbus|on cloud|跑鞋)/, 'Running', 1200, SHOE],
  ['shoes', /(af1|air force|jordan|dunk|sneaker|shoe|yeezy|trainer|loafer|鞋)/, 'Sneakers', 1400, SHOE],
  ['wallets', /(wallet|card ?holder|card case|钱包|卡包)/, 'Wallets', 300, ONE],
  ['bags', /(bag|backpack|tote|duffle|包)/, 'Bags', 1000, ONE],
  ['belts', /(\bbelts?\b|皮带|腰带)/, 'Belts', 500, ['85', '90', '95', '100', '105']],
  ['hats', /(\bhats?\b|\bcaps?\b|beanie|bucket hat|帽)/, 'Hats', 250, ONE],
  ['eyewear', /(sunglass|glasses|eyewear|眼镜)/, 'Sunglasses', 300, ONE],
  ['watches', /(watch|表)/, 'Watches', 400, ONE],
  ['jewelry', /(necklace|\brings?\b|bracelet|earring|pendant|项链|手链|戒指|耳环)/, 'Jewelry', 150, ONE],
  ['tracksuits', /(tracksuit|track suit|套装)/, 'Tracksuits', 1200, CLOTH],
  ['outerwear', /(jacket|coat|puffer|parka|windbreaker|gilet|外套|羽绒)/, 'Jackets', 1200, CLOTH],
  ['hoodies', /(hoodie|sweatshirt|sweater|crewneck|knit|jumper|cardigan|卫衣|毛衣)/, 'Hoodies', 800, CLOTH],
  ['tops', /(t-shirt|tshirt|\btee\b|shirt|polo|jersey|短袖|t恤|衬衫)/, 'T-Shirts', 300, CLOTH],
  ['pants', /(pants|jeans|trousers|shorts|joggers|sweatpants|denim|裤)/, 'Pants', 600, CLOTH],
  ['clothing', null, 'New in', 600, CLOTH],
  ['accessories', /(scarf|glove|sock|keychain|phone case|围巾|手套|袜)/, 'Accessories', 300, ONE],
];
const CATEGORIES = CATEGORY_LIST.map((c) => c[0]);
const defaultsOf = (id) => {
  const [, , sub, grams, sizes] = CATEGORY_LIST.find((c) => c[0] === id);
  return { sub, grams, sizes };
};
const TIERS = ['BUDGET', 'STANDARD', 'TOP'];

// ---------- args ----------
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const albumUrl = args.find((a) => /^https?:\/\//.test(a));
const fromFile = flag('html'); // for testing: read a saved album page instead of fetching
if (!albumUrl && !fromFile) {
  console.error('Usage: npm run import -- "<yupoo album url>" [--title "..."] [--tier TOP] [--category shoes] [--max 20]');
  process.exit(1);
}
const maxPhotos = Number(flag('max') ?? 30);
const skip = new Set();
for (const part of (flag('skip') ?? '').split(',').filter(Boolean)) {
  const [a, b] = part.split('-').map(Number);
  for (let k = a; k <= (b || a); k++) skip.add(k);
}
const makeWhite = !args.includes('--no-white');

// ---------- helpers ----------
const decode = (s) =>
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

const pick = (html, re) => {
  const m = html.match(re);
  return m ? m[1] : '';
};

async function fetchText(url, referer) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, ...(referer ? { Referer: referer } : {}) } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.text();
}

async function fetchBytes(url, referer) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Referer: referer } });
  if (!res.ok) throw new Error(`${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) throw new Error(`not an image (${type})`);
  return Buffer.from(await res.arrayBuffer());
}

const abs = (u) => (u.startsWith('//') ? `https:${u}` : u);

// ---------- parse ----------
function parseAlbum(html) {
  const rawTitle = decode(
    pick(html, /class="[^"]*showalbumheader__gallerytitle[^"]*"[^>]*>([\s\S]*?)<\/span>/) ||
      pick(html, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/) ||
      pick(html, /<title>([\s\S]*?)<\/title>/),
  );
  const descHtml = pick(html, /class="[^"]*showalbumheader__gallerysubtitle[^"]*"[^>]*>([\s\S]*?)<\/div>/);
  const description = decode(descHtml);

  // Photos: Yupoo puts the full-size path on each <img> in data-origin-src / data-path.
  const photos = [];
  const seen = new Set();
  const imgRe = /<img\b[^>]*>/g;
  for (const tag of html.match(imgRe) ?? []) {
    const origin = pick(tag, /data-origin-src="([^"]+)"/);
    const dataPath = pick(tag, /data-path="([^"]+)"/);
    const src = origin || (dataPath ? `//photo.yupoo.com${dataPath}` : '');
    if (!src || !/photo\.yupoo\.com/.test(src)) continue;
    // Folder (photo id) identifies a photo; skip duplicates like the album cover.
    const id = src.split('/').slice(-2, -1)[0];
    if (seen.has(id)) continue;
    seen.add(id);
    const dataSrc = pick(tag, /data-src="([^"]+)"/);
    const ext = (src.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const big = /\/big\.\w+$/.test(dataSrc) ? abs(dataSrc) : abs(src).replace(/\/[^/]+$/, `/big.${ext === 'jpg' ? 'jpeg' : ext}`);
    photos.push({ id, original: abs(src), big, ext });
  }
  // The album cover is the seller's chosen main shot: put it first so it becomes the thumbnail.
  const coverSrc = pick(html, /showalbumheader__gallerycover[\s\S]*?<img[^>]*?src="([^"]+)"/);
  const coverId = coverSrc.split('/').slice(-2, -1)[0];
  const ci = photos.findIndex((p) => p.id === coverId);
  if (ci > 0) photos.unshift(...photos.splice(ci, 1));
  return { rawTitle, description, descHtml, photos };
}

function findSourceUrl(text) {
  const urls = (text.match(/https?:\/\/[^\s"'<>]+/g) ?? []).map((u) => u.replace(/[),.，。]+$/, ''));
  const isMarket = (u) => /(weidian\.com|taobao\.com|tmall\.com|1688\.com)/.test(u) && !/(kakobuy|sugargoo|hipobuy|oopbuy|cnfans|superbuy|allchinabuy|cssbuy|mulebuy|acbuy)/.test(u);
  // Prefer the line that says "Original link".
  const originalLine = text.split('\n').find((l) => /original\s*link|原链接|原始链接/i.test(l));
  const fromOriginal = originalLine?.match(/https?:\/\/[^\s"'<>]+/)?.[0];
  if (fromOriginal && isMarket(fromOriginal)) return fromOriginal;
  const direct = urls.find(isMarket);
  if (direct) return direct;
  // Fall back to a marketplace link wrapped inside an agent link.
  for (const u of urls) {
    const inner = decodeURIComponent(u).match(/https?:\/\/[^\s&"']*(weidian\.com|taobao\.com|1688\.com)[^\s&"']*(?:[?&]itemI[Dd]=\d+|[?&]id=\d+)?/);
    if (inner) return inner[0];
  }
  const wid = urls.map((u) => u.match(/weidian\/(\d{6,})/)).find(Boolean);
  if (wid) return `https://weidian.com/item.html?itemID=${wid[1]}`;
  return '';
}

function cleanTitle(raw) {
  return raw
    .replace(/[　-〿㐀-鿿＀-￯]+/g, ' ') // drop Chinese text & full-width punctuation
    .replace(/^\s*\d+\s*[~\-–]\s*\d+\s*\$|^\s*\d+\s*\$/, '') // drop "21~25$" price prefix
    .replace(/\|\s*\d+\s*$/, '') // drop "| 16" photo count
    .replace(/\s+/g, ' ')
    .trim();
}

function guessPriceCny(raw) {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*(?:[~\-–]\s*\d+(?:\.\d+)?)?\s*\$/) || raw.match(/\$\s*(\d+(?:\.\d+)?)/);
  if (m) return Math.round(Number(m[1]) * USD_TO_CNY);
  const y = raw.match(/[¥￥]\s*(\d+)/) || raw.match(/(\d+)\s*(?:元|rmb|cny)/i);
  return y ? Number(y[1]) : 0;
}

function guessSizes(text) {
  const eu = [...text.matchAll(/(\d{2}(?:\.5)?)\s*[=＝]\s*us\s*\d/gi)].map((m) => m[1]);
  if (eu.length) return [...new Set(eu)];
  // "size：36 37 38 ... 48" or "Size: 40-46"
  const line = text.split('\n').find((l) => /size|尺码/i.test(l)) ?? '';
  const range = line.match(/\b(3\d|4\d)\s*[-~–]\s*(3\d|4\d)\b/);
  if (range) {
    const out = [];
    for (let k = Number(range[1]); k <= Number(range[2]); k++) out.push(String(k));
    return out;
  }
  const list = line.match(/\b(?:3\d|4\d)(?:\.5)?\b/g);
  if (list && list.length >= 3) return [...new Set(list)];
  const letters = text.match(/\b(XS|S|M|L|XL|XXL|2XL|3XL)\b/g);
  return letters ? [...new Set(letters)] : [];
}

function guessCategory(text) {
  const t = text.toLowerCase();
  return CATEGORY_LIST.find(([, re]) => re && re.test(t))?.[0] ?? 'clothing';
}

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || `product-${Date.now()}`;

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// ---------- main ----------
const html = fromFile ? await readFile(fromFile, 'utf8') : await fetchText(albumUrl);
const referer = albumUrl ? new URL(albumUrl).origin + '/' : 'https://x.yupoo.com/';
const album = parseAlbum(html);
if (!album.rawTitle && !album.photos.length) {
  console.error('Could not read this album. Is the link a Yupoo album page (…x.yupoo.com/albums/123…)?');
  process.exit(1);
}

const title = flag('title') ?? (cleanTitle(album.rawTitle) || 'New product');
const slug = flag('slug') ?? slugify(title);
const descText = `${album.description}\n${album.descHtml.match(/href="([^"]+)"/g)?.map((h) => h.slice(6, -1)).join('\n') ?? ''}`;
const sourceUrl = findSourceUrl(descText);
const category = flag('category') ?? guessCategory(`${album.rawTitle} ${album.description}`);
const tier = flag('tier') ?? 'STANDARD';
const priceCny = Number(flag('price') ?? guessPriceCny(album.rawTitle));
const sizes = guessSizes(album.description);

if (!CATEGORIES.includes(category)) throw new Error(`--category must be one of ${CATEGORIES.join(', ')}`);
if (!TIERS.includes(tier)) throw new Error(`--tier must be one of ${TIERS.join(', ')}`);

const items = await readFile(ITEMS_FILE, 'utf8');
if (items.includes(`slug: '${slug}'`)) {
  console.error(`A product with slug "${slug}" already exists. Pass --slug something-else.`);
  process.exit(1);
}

// Download photos.
const outDir = path.join(ROOT, 'public/products', slug);
await mkdir(outDir, { recursive: true });
const saved = [];
const white = [];
const qcOnly = [];
const wanted = album.photos.slice(0, maxPhotos).map((p, i) => ({ ...p, num: i + 1 })).filter((p) => !skip.has(p.num));
for (const p of wanted) {
  const name = `${String(p.num).padStart(2, '0')}.jpg`;
  const file = path.join(outDir, name);
  if (!existsSync(file)) {
    let bytes;
    for (const url of [p.big, p.original]) {
      try {
        bytes = await fetchBytes(url, referer);
        break;
      } catch {
        /* try the next size */
      }
    }
    if (!bytes) {
      console.warn(`  ! photo ${p.num} failed to download, skipped`);
      continue;
    }
    // Keep the QC photo as-is, just resized so the site stays fast.
    await sharp(bytes).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toFile(file);
  }
  saved.push(`/products/${slug}/${name}`);
  if (makeWhite) {
    await mkdir(path.join(outDir, 'white'), { recursive: true });
    const wfile = path.join(outDir, 'white', name);
    const res = await whiteBackground(file, wfile).catch((err) => ({ ok: false, reason: err.message }));
    if (res.ok && res.gallery) white.push(`/products/${slug}/white/${name}`);
    else {
      qcOnly.push(`${p.num} (${res.reason})`);
      if (res.ok) await rm(wfile, { force: true });
    }
  }
  process.stdout.write(`  photo ${p.num}/${album.photos.length}\r`);
}
console.log('');
if (!saved.length) {
  console.error('No photos could be downloaded, so nothing was added. Check the link or your internet connection.');
  process.exit(1);
}

// Next id.
const ids = [...items.matchAll(/id: 'ma-(\d+)'/g)].map((m) => Number(m[1]));
const id = `ma-${String((ids.length ? Math.max(...ids) : 0) + 1).padStart(3, '0')}`;
const gallery = white.length ? white : saved.slice(0, 1);
const thumb = gallery[0] ?? '';

const notes = [];
if (album.description) {
  const sizeLine = album.description.split('\n').find((l) => /size|尺码/i.test(l));
  if (sizeLine) notes.push(sizeLine.trim());
}

const entry = `  // DRAFT imported from Yupoo: ${albumUrl ?? fromFile}
  // Check: title, priceCny, tier, category, subCategory, and delete photos you don't want.
  {
    id: ${q(id)},
    slug: ${q(slug)},
    title: ${q(title)},
    category: ${q(category)},
    subCategory: ${q(defaultsOf(category).sub)},
    priceCny: ${priceCny}, // guessed from the album title, check it
    weightGrams: ${defaultsOf(category).grams},
    tier: ${q(tier)},
    images: [
${gallery.map((s) => `      ${q(s)},`).join('\n')}
    ],
    variants: [{ name: 'Default', image: ${q(thumb)} }],
    sizes: [${(sizes.length ? sizes : defaultsOf(category).sizes).map(q).join(', ')}],
    qcImages: [
${saved.map((s) => `      ${q(s)},`).join('\n')}
    ],
    sourceUrl: ${q(sourceUrl)},
    notes: [${notes.map(q).join(', ')}],
    clicks: 0,
  },
`;

const marker = /\n\];\s*\n\s*export const getItemBySlug/;
if (!marker.test(items)) throw new Error('Could not find the end of the ITEMS list in src/data/items.ts');
await writeFile(ITEMS_FILE, items.replace(marker, (m) => `\n${entry}${m.slice(1)}`));

console.log(`Added draft "${title}" (${id})`);
console.log(`  source link: ${sourceUrl || 'NOT FOUND, add it by hand'}`);
console.log(`  price guess: ¥${priceCny}   tier: ${tier}   category: ${category}`);
console.log(`  photos:      ${saved.length} QC photos, ${white.length} white-background shots in public/products/${slug}/`);
if (qcOnly.length) console.log(`  QC only, not in the gallery: photo ${qcOnly.join(', ')}`);
console.log('Now run "npm run dev" and open the site to check it.');
