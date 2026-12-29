import type { BusinessType } from '@e-stock/contracts';

/**
 * The beginnings of words that point to a kind of business, in English and French, without accents.
 * When two kinds match equally well, the first in this list wins.
 */
const wordStarts: readonly (readonly [BusinessType, readonly string[]])[] = [
  ['PHARMACY', ['pharma', 'farmac', 'farumasi', 'medicine', 'medical', 'drugstore', 'clinic']],
  ['RESTAURANT', ['restaurant', 'cafe', 'coffee', 'baker', 'catering', 'hotel', 'boulangerie']],
  ['BEVERAGES', ['beverage', 'drink', 'beer', 'liquor', 'wine', 'brasserie', 'boisson']],
  ['AUTO_PARTS', ['auto', 'garage', 'spare', 'tyre', 'tire', 'vehicle', 'motorcycle', 'mechanic']],
  ['AGRICULTURE', ['agri', 'agro', 'farmer', 'farming', 'seed', 'fertili', 'livestock', 'veterin']],
  [
    'HARDWARE',
    ['hardware', 'quincaillerie', 'construction', 'cement', 'plumb', 'paint', 'building'],
  ],
  ['ELECTRONICS', ['electronic', 'phone', 'smartphone', 'telephone', 'computer', 'laptop']],
  ['COSMETICS', ['cosmetic', 'beauty', 'salon', 'hair', 'perfume', 'skincare', 'makeup']],
  ['CLOTHING', ['cloth', 'fashion', 'shoe', 'textile', 'tailor', 'garment', 'vetement']],
  ['STATIONERY', ['stationer', 'book', 'papeterie', 'librairie', 'printing']],
  ['FURNITURE', ['furnit', 'meuble', 'mattress', 'carpent', 'sofa']],
  ['GROCERY', ['grocer', 'supermarket', 'minimarket', 'alimentation', 'epicerie', 'food']],
];

function wordsIn(text: string): string[] {
  const withoutAccents = text.normalize('NFD').replace(/\p{Mark}/gu, '');
  return withoutAccents.toLowerCase().match(/\p{Letter}+/gu) ?? [];
}

/** Returns `null` when no word gives a hint. */
export function detectBusinessType(text: string): BusinessType | null {
  const words = wordsIn(text);
  let best: BusinessType | null = null;
  let bestCount = 0;
  for (const [businessType, starts] of wordStarts) {
    const count = words.filter((word) => starts.some((start) => word.startsWith(start))).length;
    if (count > bestCount) {
      best = businessType;
      bestCount = count;
    }
  }
  return best;
}
