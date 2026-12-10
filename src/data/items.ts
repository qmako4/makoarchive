import type { Category, Item } from '../types';

/**
 * The catalogue. New products are added at the end of ITEMS (newest last) by the
 * /admin page or `npm run import`. Keep the closing `];` followed by getItemBySlug:
 * the admin page looks for it to know where to add.
 */

/** Fallback pictures for category circles (a category with products uses its newest product photo). */
const u = (id: string, w = 900, extra = '') =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${w}&q=80${extra}`;

export const CATEGORIES: Category[] = [
  { id: 'clothing', label: 'Clothing', image: u('1521572163474-6864f9cf17ab', 200) },
  { id: 'outerwear', label: 'Outerwear', image: u('1551028719-00167b16eac5', 200) },
  { id: 'shoes', label: 'Shoes', image: u('1549298916-b41d501d3772', 200) },
  { id: 'running', label: 'Running', image: u('1542291026-7eec264c27ff', 200) },
  { id: 'bags', label: 'Bags', image: u('1548036328-c9fa89d128fa', 200) },
  { id: 'watches', label: 'Watches', image: u('1523275335684-37898b6baf30', 200) },
  { id: 'jewelry', label: 'Jewelry', image: u('1515562141207-7a88fb7ce338', 200) },
  { id: 'accessories', label: 'Accessories', image: u('1572635196237-14b3f281503f', 200) },
];

export const ITEMS: Item[] = [
  // Imported from Yupoo: https://woodtableguy888.x.yupoo.com/albums/187859761
  {
    id: 'ma-013',
    slug: 'denim-tears-x-nike-air-force-1-low-black',
    title: 'Denim Tears x Nike Air Force 1 Low Black',
    category: 'shoes',
    subCategory: 'Sneakers',
    priceCny: 151,
    weightGrams: 1400,
    tier: 'STANDARD',
    images: [
      '/products/denim-tears-x-nike-air-force-1-low-black/white/01.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/09.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/10.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/11.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/13.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/14.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/15.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/white/16.jpg',
    ],
    variants: [{ name: 'Default', image: '/products/denim-tears-x-nike-air-force-1-low-black/white/01.jpg' }],
    sizes: ['40', '40.5', '41', '42', '42.5', '43', '44', '44.5', '45', '46'],
    qcImages: [
      '/products/denim-tears-x-nike-air-force-1-low-black/01.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/09.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/10.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/11.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/12.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/13.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/14.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/15.jpg',
      '/products/denim-tears-x-nike-air-force-1-low-black/16.jpg',
    ],
    sourceUrl: 'https://shop1808531213.v.weidian.com/item.html?itemID=7857952266',
    notes: ['Size： 40＝Us7 40.5＝Us7.5 41＝Us8 42＝Us8.5 42.5＝Us9 43＝Us9.5 44＝Us10 44.5＝Us10.5 45＝Us11 46＝Us12'],
    clicks: 0,
  },
  // DRAFT imported from Yupoo: https://woodtableguy888.x.yupoo.com/albums/243975838?uid=1&isSubCate=false&referrercate=4840397
  // Check: title, priceCny, tier, category, subCategory, and delete photos you don't want.
  {
    id: 'ma-014',
    slug: 'dior-b30-sneaker-white',
    title: 'Dior B30 Sneaker White',
    category: 'shoes',
    subCategory: 'Sneakers',
    priceCny: 216, // guessed from the album title, check it
    weightGrams: 1400,
    tier: 'STANDARD',
    images: [
      '/products/dior-b30-sneaker-white/white/01.jpg',
      '/products/dior-b30-sneaker-white/white/03.jpg',
      '/products/dior-b30-sneaker-white/white/04.jpg',
      '/products/dior-b30-sneaker-white/white/05.jpg',
      '/products/dior-b30-sneaker-white/white/06.jpg',
      '/products/dior-b30-sneaker-white/white/07.jpg',
      '/products/dior-b30-sneaker-white/white/09.jpg',
      '/products/dior-b30-sneaker-white/white/10.jpg',
      '/products/dior-b30-sneaker-white/white/11.jpg',
      '/products/dior-b30-sneaker-white/white/25.jpg',
      '/products/dior-b30-sneaker-white/white/26.jpg',
    ],
    variants: [{ name: 'Default', image: '/products/dior-b30-sneaker-white/white/01.jpg' }],
    sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48'],
    qcImages: [
      '/products/dior-b30-sneaker-white/01.jpg',
      '/products/dior-b30-sneaker-white/03.jpg',
      '/products/dior-b30-sneaker-white/04.jpg',
      '/products/dior-b30-sneaker-white/05.jpg',
      '/products/dior-b30-sneaker-white/06.jpg',
      '/products/dior-b30-sneaker-white/07.jpg',
      '/products/dior-b30-sneaker-white/08.jpg',
      '/products/dior-b30-sneaker-white/09.jpg',
      '/products/dior-b30-sneaker-white/10.jpg',
      '/products/dior-b30-sneaker-white/11.jpg',
      '/products/dior-b30-sneaker-white/12.jpg',
      '/products/dior-b30-sneaker-white/13.jpg',
      '/products/dior-b30-sneaker-white/14.jpg',
      '/products/dior-b30-sneaker-white/15.jpg',
      '/products/dior-b30-sneaker-white/16.jpg',
      '/products/dior-b30-sneaker-white/17.jpg',
      '/products/dior-b30-sneaker-white/18.jpg',
      '/products/dior-b30-sneaker-white/19.jpg',
      '/products/dior-b30-sneaker-white/20.jpg',
      '/products/dior-b30-sneaker-white/21.jpg',
      '/products/dior-b30-sneaker-white/22.jpg',
      '/products/dior-b30-sneaker-white/23.jpg',
      '/products/dior-b30-sneaker-white/24.jpg',
      '/products/dior-b30-sneaker-white/25.jpg',
      '/products/dior-b30-sneaker-white/26.jpg',
      '/products/dior-b30-sneaker-white/27.jpg',
      '/products/dior-b30-sneaker-white/28.jpg',
      '/products/dior-b30-sneaker-white/29.jpg',
      '/products/dior-b30-sneaker-white/30.jpg',
      '/products/dior-b30-sneaker-white/31.jpg',
    ],
    sourceUrl: 'https://weidian.com/item.html?itemID=7813212965',
    notes: ['size：36 37 38 39 40 41 42 43 44 45 46 47 48'],
    clicks: 0,
  },
  // DRAFT imported from Yupoo: https://woodtableguy888.x.yupoo.com/albums/259655681?uid=1&isSubCate=false&referrercate=4919026
  // Check: title, priceCny, tier, category, subCategory, and delete photos you don't want.
  {
    id: 'ma-015',
    slug: 'go-batch-prada-america-s-cup-zl-1-2',
    title: 'GO Batch PRADA America\'s Cup ZL#1.2',
    category: 'shoes',
    subCategory: 'Sneakers',
    priceCny: 151, // guessed from the album title, check it
    weightGrams: 1400,
    tier: 'STANDARD',
    images: [
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/01.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/03.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/05.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/06.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/07.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/08.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/09.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/white/10.jpg',
    ],
    variants: [{ name: 'Default', image: '/products/go-batch-prada-america-s-cup-zl-1-2/white/01.jpg' }],
    sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47'],
    qcImages: [
      '/products/go-batch-prada-america-s-cup-zl-1-2/01.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/02.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/03.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/04.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/05.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/06.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/07.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/08.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/09.jpg',
      '/products/go-batch-prada-america-s-cup-zl-1-2/10.jpg',
    ],
    sourceUrl: 'https://shop1808531213.v.weidian.com/item.html?itemID=7869682103',
    notes: ['Size: 36 37 38 39 40 41 42 43 44 45 46 47'],
    clicks: 0,
  },
];

export const getItemBySlug = (slug: string) => ITEMS.find((i) => i.slug === slug);
export const getItemById = (id: string) => ITEMS.find((i) => i.id === id);
export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id);
