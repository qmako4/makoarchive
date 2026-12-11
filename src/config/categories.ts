/**
 * The one list of shop categories. To add a category, add a line here: the shop's category circles,
 * the /admin Category picker, the automatic guess and the publish check all read this list.
 *
 * - `label`    the name shoppers see
 * - `guess`    words in a product title (English or Chinese) that put it in this category. Checked from top
 *              to bottom, so a more specific category (Slides) must come before a broader one (Shoes).
 * - `sub`, `grams`, `sizes`  what a new product in this category starts with in /admin
 * - `image`    picture for the circle until the category has a product (then its newest product photo is used)
 *
 * The order of this list is the order of the circles in the shop.
 * scripts/import-yupoo.mjs keeps its own copy of the ids and guesses (it runs without TypeScript).
 */
export interface CategoryDef {
  id: string;
  label: string;
  guess?: RegExp;
  sub: string;
  grams: number;
  sizes: string[];
  image?: string;
}

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=200&h=200&q=80`;
const SHOE_SIZES = ['40', '41', '42', '43', '44'];
const CLOTH_SIZES = ['S', 'M', 'L', 'XL'];
const ONE = ['One size'];

export const CATEGORY_LIST = [
  // Footwear
  { id: 'slides', label: 'Slides & Sandals', guess: /(slide|sandal|slipper|foam runner|拖鞋|凉鞋)/, sub: 'Slides', grams: 900, sizes: SHOE_SIZES },
  { id: 'boots', label: 'Boots', guess: /(\bboots?\b|靴)/, sub: 'Boots', grams: 1800, sizes: SHOE_SIZES },
  {
    id: 'running',
    label: 'Running',
    guess: /(running|runner|hoka|gel-|kayano|nimbus|on cloud|跑鞋)/,
    sub: 'Running',
    grams: 1200,
    sizes: SHOE_SIZES,
    image: unsplash('1542291026-7eec264c27ff'),
  },
  {
    id: 'shoes',
    label: 'Shoes',
    guess: /(af1|air force|jordan|dunk|sneaker|shoe|yeezy|trainer|loafer|鞋)/,
    sub: 'Sneakers',
    grams: 1400,
    sizes: SHOE_SIZES,
    image: unsplash('1549298916-b41d501d3772'),
  },
  // Bags and small leather goods
  { id: 'wallets', label: 'Wallets', guess: /(wallet|card ?holder|card case|钱包|卡包)/, sub: 'Wallets', grams: 300, sizes: ONE },
  {
    id: 'bags',
    label: 'Bags',
    guess: /(bag|backpack|tote|duffle|包)/,
    sub: 'Bags',
    grams: 1000,
    sizes: ONE,
    image: unsplash('1548036328-c9fa89d128fa'),
  },
  // Accessories
  { id: 'belts', label: 'Belts', guess: /(\bbelts?\b|皮带|腰带)/, sub: 'Belts', grams: 500, sizes: ['85', '90', '95', '100', '105'] },
  { id: 'hats', label: 'Hats & Caps', guess: /(\bhats?\b|\bcaps?\b|beanie|bucket hat|帽)/, sub: 'Hats', grams: 250, sizes: ONE },
  { id: 'eyewear', label: 'Sunglasses', guess: /(sunglass|glasses|eyewear|眼镜)/, sub: 'Sunglasses', grams: 300, sizes: ONE },
  {
    id: 'watches',
    label: 'Watches',
    guess: /(watch|表)/,
    sub: 'Watches',
    grams: 400,
    sizes: ONE,
    image: unsplash('1523275335684-37898b6baf30'),
  },
  {
    id: 'jewelry',
    label: 'Jewelry',
    guess: /(necklace|\brings?\b|bracelet|earring|pendant|项链|手链|戒指|耳环)/,
    sub: 'Jewelry',
    grams: 150,
    sizes: ONE,
    image: unsplash('1515562141207-7a88fb7ce338'),
  },
  // Clothing
  { id: 'tracksuits', label: 'Tracksuits & Sets', guess: /(tracksuit|track suit|套装)/, sub: 'Tracksuits', grams: 1200, sizes: CLOTH_SIZES },
  {
    id: 'outerwear',
    label: 'Outerwear',
    guess: /(jacket|coat|puffer|parka|windbreaker|gilet|外套|羽绒)/,
    sub: 'Jackets',
    grams: 1200,
    sizes: CLOTH_SIZES,
    image: unsplash('1551028719-00167b16eac5'),
  },
  {
    id: 'hoodies',
    label: 'Hoodies & Knitwear',
    guess: /(hoodie|sweatshirt|sweater|crewneck|knit|jumper|cardigan|卫衣|毛衣)/,
    sub: 'Hoodies',
    grams: 800,
    sizes: CLOTH_SIZES,
  },
  { id: 'tops', label: 'T-Shirts & Tops', guess: /(t-shirt|tshirt|\btee\b|shirt|polo|jersey|短袖|t恤|衬衫)/, sub: 'T-Shirts', grams: 300, sizes: CLOTH_SIZES },
  { id: 'pants', label: 'Pants & Shorts', guess: /(pants|jeans|trousers|shorts|joggers|sweatpants|denim|裤)/, sub: 'Pants', grams: 600, sizes: CLOTH_SIZES },
  {
    id: 'clothing',
    label: 'Clothing',
    sub: 'New in',
    grams: 600,
    sizes: CLOTH_SIZES,
    image: unsplash('1521572163474-6864f9cf17ab'),
  },
  {
    id: 'accessories',
    label: 'Accessories',
    guess: /(scarf|glove|sock|keychain|phone case|围巾|手套|袜)/,
    sub: 'Accessories',
    grams: 300,
    sizes: ONE,
    image: unsplash('1572635196237-14b3f281503f'),
  },
] as const satisfies readonly CategoryDef[];

export type CategoryId = (typeof CATEGORY_LIST)[number]['id'];

export const CATEGORY_IDS = CATEGORY_LIST.map((c) => c.id) as CategoryId[];

const BY_ID = new Map<string, CategoryDef>(CATEGORY_LIST.map((c) => [c.id, c]));
export const categoryDef = (id: string) => BY_ID.get(id);
export const categoryLabel = (id: string) => BY_ID.get(id)?.label ?? id;

/** Picks a category from a product title or description. Falls back to Clothing. */
export function guessCategory(text: string): CategoryId {
  const t = text.toLowerCase();
  for (const c of CATEGORY_LIST as readonly CategoryDef[]) if (c.guess?.test(t)) return c.id as CategoryId;
  return 'clothing';
}

/** What a new product in this category starts with. */
export function categoryDefaults(id: string) {
  const c = BY_ID.get(id) ?? BY_ID.get('clothing')!;
  return { subCategory: c.sub, weightGrams: c.grams, sizes: [...c.sizes] };
}
