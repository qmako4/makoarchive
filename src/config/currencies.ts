export type CurrencyCode = 'GBP' | 'USD' | 'EUR';

export interface Currency {
  code: CurrencyCode;
  symbol: string;
  label: string;
  /** How many units of this currency one CNY buys. Update periodically. */
  perCny: number;
}

/**
 * Static conversion rates from CNY.
 * ⚠️ Update these occasionally (or wire them to an FX API) — last set Dec 2026.
 */
export const CURRENCIES: Record<CurrencyCode, Currency> = {
  GBP: { code: 'GBP', symbol: '£', label: 'British Pound', perCny: 0.108 },
  USD: { code: 'USD', symbol: '$', label: 'US Dollar', perCny: 0.138 },
  EUR: { code: 'EUR', symbol: '€', label: 'Euro', perCny: 0.129 },
};

export const CURRENCY_ORDER: CurrencyCode[] = ['GBP', 'USD', 'EUR'];
export const DEFAULT_CURRENCY: CurrencyCode = 'GBP';
export const CURRENCY_STORAGE_KEY = 'ma:currency';

export function convertFromCny(cny: number, code: CurrencyCode): number {
  return cny * CURRENCIES[code].perCny;
}

export function formatPrice(cny: number, code: CurrencyCode): string {
  const value = convertFromCny(cny, code);
  const c = CURRENCIES[code];
  return `${c.symbol}${value.toFixed(value >= 100 ? 0 : 2)}`;
}

export function formatCny(cny: number): string {
  return `¥${Math.round(cny).toLocaleString('en-GB')}`;
}

/**
 * Rough international shipping estimate in CNY, based on parcel weight.
 * Modelled on a typical economy EU/UK/US line: first 500 g + each extra 500 g.
 * Tweak to match the lines your audience actually uses.
 */
export const SHIPPING = {
  packagingGrams: 250,
  firstBlockCny: 110,
  extraBlockCny: 38,
  blockGrams: 500,
};

export function estimateShippingCny(totalGrams: number): number {
  if (totalGrams <= 0) return 0;
  const grams = totalGrams + SHIPPING.packagingGrams;
  const blocks = Math.ceil(grams / SHIPPING.blockGrams);
  return SHIPPING.firstBlockCny + Math.max(0, blocks - 1) * SHIPPING.extraBlockCny;
}
