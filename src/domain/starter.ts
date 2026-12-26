import type { IconKey, Millimes } from './types';

interface StarterProduct {
  key: string;
  icon: IconKey;
  /** A starting price the owner checks and corrects. null when no reliable one was found. */
  price: Millimes | null;
}

/**
 * Common products offered on the first run. Names, and the size each price is for, are in the strings file.
 *
 * Prices were looked up in December 2026 and are only a starting point:
 * - regulated: milk, sugar, oil, semolina, couscous (Ministry of Trade list), flour, bread
 *   (tunisiatms.com, 2024), water (published maximum), tea (maximum per kilo)
 * - seen in supermarkets: coffee, tomato, harissa, tuna, yogurt, bleach, tissues
 * - estimated from the price of a dozen: eggs
 */
export const STARTER_PRODUCTS = [
  { key: 'milk', icon: 'carton', price: 1350 },
  { key: 'bread', icon: 'bag', price: 190 },
  { key: 'sugar', icon: 'bag', price: 1400 },
  { key: 'oil', icon: 'bottle', price: 900 },
  { key: 'water', icon: 'bottle', price: 850 },
  { key: 'eggs', icon: 'egg', price: 1600 },
  { key: 'coffee', icon: 'bag', price: 4965 },
  { key: 'tea', icon: 'glass', price: 1600 },
  { key: 'yogurt', icon: 'glass', price: 580 },
  { key: 'couscous', icon: 'bag', price: 795 },
  { key: 'semolina', icon: 'bag', price: 790 },
  { key: 'flour', icon: 'bag', price: 850 },
  { key: 'tomato', icon: 'can', price: 4270 },
  { key: 'harissa', icon: 'can', price: 1650 },
  { key: 'tuna', icon: 'can', price: 8400 },
  { key: 'bleach', icon: 'bottle', price: 3390 },
  { key: 'tissues', icon: 'bag', price: 4390 },
  { key: 'pasta', icon: 'bag', price: null },
  { key: 'rice', icon: 'bag', price: null },
  { key: 'butter', icon: 'carton', price: null },
  { key: 'cheese', icon: 'carton', price: null },
  { key: 'salt', icon: 'bag', price: null },
  { key: 'chickpeas', icon: 'bag', price: null },
  { key: 'lentils', icon: 'bag', price: null },
  { key: 'soda', icon: 'bottle', price: null },
  { key: 'juice', icon: 'bottle', price: null },
  { key: 'biscuits', icon: 'bag', price: null },
  { key: 'chocolate', icon: 'bag', price: null },
  { key: 'soap', icon: 'carton', price: null },
  { key: 'detergent', icon: 'bag', price: null },
] as const satisfies readonly StarterProduct[];
