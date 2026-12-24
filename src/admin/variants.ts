/**
 * Colour / style variants (and sizes) for the admin page.
 * Sources, best first:
 *   - Weidian's public SKU data (thor.weidian.com), for Weidian links and Yupoo albums whose source is Weidian.
 *   - The SKU block of a Taobao / 1688 page, when the site lets the server read it (often it doesn't).
 *   - "Colour: …" lines in a Yupoo album description (names only, no photos).
 * Pure code: no DOM, no Node APIs.
 */

export interface DraftVariant {
  name: string;
  /** A photo URL for this variant (from the listing), if there is one. */
  image?: string;
}

interface Dim {
  title: string;
  values: DraftVariant[];
}

const COLOURS: [RegExp, string][] = [
  [/藏青|藏蓝|深蓝/, 'Navy'],
  [/军绿/, 'Army green'],
  [/酒红/, 'Burgundy'],
  [/天蓝|浅蓝/, 'Light blue'],
  [/深灰/, 'Dark grey'],
  [/浅灰/, 'Light grey'],
  [/米白|奶白/, 'Cream'],
  [/米色|米黄/, 'Beige'],
  [/卡其/, 'Khaki'],
  [/杏色/, 'Apricot'],
  [/咖啡|咖色/, 'Coffee'],
  [/棕色|褐色/, 'Brown'],
  [/黑白/, 'Black/White'],
  [/白黑/, 'White/Black'],
  [/黑色?/, 'Black'],
  [/白色?/, 'White'],
  [/红色?/, 'Red'],
  [/灰色?/, 'Grey'],
  [/蓝色?/, 'Blue'],
  [/绿色?/, 'Green'],
  [/黄色?/, 'Yellow'],
  [/粉色?|粉红/, 'Pink'],
  [/紫色?/, 'Purple'],
  [/橙色?|橘色?/, 'Orange'],
  [/银色?/, 'Silver'],
  [/金色?/, 'Gold'],
];

/** Turns common Chinese colour words into English; keeps any Latin text (often the real colourway name). */
export function englishName(raw: string) {
  const s = raw.replace(/\s+/g, ' ').trim();
  if (!/[\u3400-\u9fff]/.test(s)) return s;
  const latin = s.replace(/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef【】（）()]+/g, ' ').replace(/\s+/g, ' ').trim();
  let rest = s;
  const words: string[] = [];
  for (const [re, en] of COLOURS) {
    if (re.test(rest)) {
      words.push(en);
      rest = rest.replace(re, ' ');
    }
  }
  const colour = words.join(' / ');
  if (latin && colour) return words.every((w) => latin.toLowerCase().includes(w.toLowerCase())) ? latin : `${latin} (${colour})`;
  return latin || colour || s;
}

const SIZE_TITLE = /尺码|尺寸|码数|鞋码|size/i;
const isSizeValue = (v: string) => /^(\d{2}(\.5)?|[2-4]?X{0,3}[SML]|XXL|XXXL|\d?XL|均码|one ?size|F)(码)?$/i.test(v.trim());

/** "40码" → "40", "均码" → "One size". */
export const cleanSize = (v: string) => (/均码|free/i.test(v) ? 'One size' : v.replace(/码|\s+/g, '').trim());

const abs = (u: string) => (u.startsWith('//') ? `https:${u}` : u.replace(/^http:/, 'https:'));

/**
 * Finds option groups in any SKU JSON: an array of objects that each have a title-like key and an array of
 * value objects with a name-like key (and maybe an image). Works for Weidian's attrList and Taobao's skuBase.props.
 */
export function dimsFromJson(root: unknown): Dim[] {
  const dims: Dim[] = [];
  const titleKey = (o: Record<string, unknown>) => ['attrTitle', 'name', 'title', 'propName', 'attrName', 'label'].find((k) => typeof o[k] === 'string');
  const valuesKey = (o: Record<string, unknown>) => ['attrValues', 'values', 'value', 'valueList', 'items', 'options'].find((k) => Array.isArray(o[k]));
  const nameOf = (v: Record<string, unknown>) =>
    ['attrValue', 'name', 'valueName', 'value', 'text', 'title'].map((k) => v[k]).find((x): x is string => typeof x === 'string' && !!x.trim());
  const imgOf = (v: Record<string, unknown>) =>
    ['img', 'image', 'imgUrl', 'imageUrl', 'pic', 'picUrl'].map((k) => v[k]).find((x): x is string => typeof x === 'string' && /\.(jpe?g|png|webp)|geilicdn|alicdn/i.test(x));
  const seen = new Set<unknown>();
  const walk = (x: unknown, depth: number) => {
    if (!x || typeof x !== 'object' || depth > 12 || seen.has(x)) return;
    seen.add(x);
    if (Array.isArray(x)) {
      const groups = x.filter((o): o is Record<string, unknown> => !!o && typeof o === 'object' && !Array.isArray(o));
      const asDims = groups
        .map((o): Dim | null => {
          const tk = titleKey(o);
          const vk = valuesKey(o);
          if (!tk || !vk) return null;
          const values = (o[vk] as unknown[])
            .filter((v): v is Record<string, unknown> => !!v && typeof v === 'object')
            .map((v): DraftVariant => {
              const img = imgOf(v);
              return img ? { name: nameOf(v) ?? '', image: abs(img) } : { name: nameOf(v) ?? '' };
            })
            .filter((v) => v.name);
          return values.length ? { title: String(o[tk]), values } : null;
        })
        .filter((d): d is Dim => !!d);
      if (asDims.length && asDims.length === groups.length) {
        dims.push(...asDims);
        return;
      }
      x.forEach((v) => walk(v, depth + 1));
      return;
    }
    Object.values(x as Record<string, unknown>).forEach((v) => walk(v, depth + 1));
  };
  walk(root, 0);
  return dims;
}

/** Splits option groups into colour/style variants and sizes. */
export function splitDims(dims: Dim[]): { variants: DraftVariant[]; sizes: string[] } {
  const sizeDim = dims.find((d) => SIZE_TITLE.test(d.title)) ?? dims.find((d) => d.values.every((v) => isSizeValue(cleanSize(v.name))));
  const others = dims.filter((d) => d !== sizeDim);
  // The group with pictures is the colourway; otherwise the first non-size group.
  const main = others.find((d) => d.values.some((v) => v.image)) ?? others[0];
  const seen = new Set<string>();
  const variants = (main?.values ?? [])
    .map((v) => ({ name: englishName(v.name).slice(0, 80), image: v.image }))
    .filter((v) => v.name && !seen.has(v.name.toLowerCase()) && seen.add(v.name.toLowerCase()))
    .slice(0, 30);
  const sizes = [...new Set((sizeDim?.values ?? []).map((v) => cleanSize(v.name)).filter(Boolean))].slice(0, 40);
  return { variants, sizes };
}

/** Extracts the first JSON array or object that starts right after `key` in a page's script. */
function jsonAfter(html: string, key: string): unknown {
  const at = html.indexOf(key);
  if (at < 0) return null;
  let i = at + key.length;
  while (i < html.length && html[i] !== '[' && html[i] !== '{') i++;
  const open = html[i];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inStr = false;
  for (let j = i; j < html.length && j < i + 400000; j++) {
    const c = html[j];
    if (inStr) {
      if (c === '\\') j++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) {
      try {
        return JSON.parse(html.slice(i, j + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** SKU options from a Taobao / Tmall / 1688 page, when the page includes them. */
export function skusFromPage(html: string) {
  for (const key of ['"skuBase"', '"skuProps"', '"props"', '"skuModel"']) {
    const dims = dimsFromJson(jsonAfter(html, key));
    if (dims.length) return splitDims(dims);
  }
  return { variants: [], sizes: [] };
}

/** Weidian's public SKU endpoint for an item id. */
export const weidianSkuUrl = (itemId: string) =>
  `https://thor.weidian.com/detail/getItemSkuInfo/1.0?param=${encodeURIComponent(JSON.stringify({ itemId }))}`;

export function skusFromWeidian(json: unknown) {
  return splitDims(dimsFromJson(json));
}

/** "Colour: Black / White / Grey" or "颜色：黑色 白色" lines in a Yupoo album description (names only). */
export function variantsFromText(text: string): DraftVariant[] {
  const line = text.split('\n').find((l) => /^\s*(colou?rs?|colorway|颜色|配色)\s*[:：]/i.test(l));
  if (!line) return [];
  const list = line.replace(/^[^:：]*[:：]/, '');
  const seen = new Set<string>();
  return list
    .split(/[\/,，、|;；]+|\s{2,}/)
    .map((s) => englishName(s.trim()))
    .filter((s) => s && s.length <= 60 && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, 20)
    .map((name) => ({ name }));
}
