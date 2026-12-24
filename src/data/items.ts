import { CATEGORY_LIST } from '../config/categories';
import type { Category, Item } from '../types';

/**
 * The catalogue. New products are added at the end of ITEMS (newest last) by the
 * /admin page or `npm run import`. Keep the closing `];` followed by getItemBySlug:
 * the admin page looks for it to know where to add.
 */

/** The categories themselves are listed in src/config/categories.ts. */
export const CATEGORIES: Category[] = CATEGORY_LIST.map((c) => ({ id: c.id, label: c.label, image: 'image' in c ? c.image : undefined }));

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
  // Added from the admin page: https://weidian.com/item.html?itemID=7840836112
  {
    id: 'ma-015',
    slug: 'a',
    title: 'She’ll Jacket',
    category: 'outerwear',
    subCategory: 'Jackets',
    priceCny: 510,
    weightGrams: 1200,
    tier: 'STANDARD',
    images: [
      '/products/a/white/01.jpg',
      '/products/a/white/02.jpg',
      '/products/a/white/03.jpg',
      '/products/a/white/04.jpg',
      '/products/a/white/05.jpg',
    ],
    variants: [{ name: 'Default', image: '/products/a/white/01.jpg' }],
    sizes: ['S', 'M', 'L', 'XL'],
    qcImages: [
      '/products/a/01.jpg',
      '/products/a/02.jpg',
      '/products/a/03.jpg',
      '/products/a/04.jpg',
      '/products/a/05.jpg',
    ],
    sourceUrl: 'https://weidian.com/item.html?itemID=7840836112',
    notes: [],
    clicks: 0,
  },
];

export const getItemBySlug = (slug: string) => ITEMS.find((i) => i.slug === slug);
export const getItemById = (id: string) => ITEMS.find((i) => i.id === id);
export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id);
