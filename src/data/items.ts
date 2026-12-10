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
      '/products/denim-tears-x-nike-air-force-1-low-black/white/12.jpg',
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
];

export const getItemBySlug = (slug: string) => ITEMS.find((i) => i.slug === slug);
export const getItemById = (id: string) => ITEMS.find((i) => i.id === id);
export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id);
