export type QualityTier = 'BUDGET' | 'STANDARD' | 'TOP' | '1:1';

export type CategoryId =
  | 'clothing'
  | 'outerwear'
  | 'shoes'
  | 'running'
  | 'bags'
  | 'watches'
  | 'jewelry'
  | 'accessories';

export interface Category {
  id: CategoryId;
  label: string;
  image: string;
}

export interface Variant {
  /** Colourway or batch name shown in the selector, e.g. "Triple Black · LJR batch" */
  name: string;
  image: string;
  /** Optional CSS filter used to tint placeholder imagery for demo variants. */
  filter?: string;
}

export interface Item {
  id: string;
  slug: string;
  title: string;
  category: CategoryId;
  subCategory: string;
  /** Seller price in Chinese Yuan. All display prices are converted from this. */
  priceCny: number;
  /** Approximate warehouse weight in grams (incl. box where relevant). */
  weightGrams: number;
  tier: QualityTier;
  /** Multi-angle studio shots for the main gallery. */
  images: string[];
  variants: Variant[];
  sizes: string[];
  /** Warehouse inspection photos. Empty array = no verified QC yet. */
  qcImages: string[];
  /** Raw marketplace link (Taobao / Weidian / 1688). Rewritten per agent. */
  sourceUrl: string;
  notes: string[];
  bestSeller?: boolean;
  /** Relative click popularity per agent, used for the "Trending" shelf. */
  clicks: number;
}

export interface HaulEntry {
  key: string;
  itemId: string;
  variant: string;
  size: string;
  qty: number;
}
