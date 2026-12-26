import type { IconKey } from './types';

/** Common products offered on the first run. Names are in the strings file. No prices: the owner types his own. */
export const STARTER_PRODUCTS = [
  { key: 'milk', icon: 'carton' }, { key: 'sugar', icon: 'bag' }, { key: 'coffee', icon: 'bag' }, { key: 'oil', icon: 'bottle' },
  { key: 'water', icon: 'bottle' }, { key: 'pasta', icon: 'bag' }, { key: 'tomato', icon: 'can' }, { key: 'harissa', icon: 'can' },
  { key: 'couscous', icon: 'bag' }, { key: 'semolina', icon: 'bag' }, { key: 'eggs', icon: 'egg' }, { key: 'tea', icon: 'glass' },
  { key: 'flour', icon: 'bag' }, { key: 'rice', icon: 'bag' }, { key: 'bread', icon: 'bag' }, { key: 'yogurt', icon: 'glass' },
  { key: 'butter', icon: 'carton' }, { key: 'cheese', icon: 'carton' }, { key: 'tuna', icon: 'can' }, { key: 'salt', icon: 'bag' },
  { key: 'chickpeas', icon: 'bag' }, { key: 'lentils', icon: 'bag' }, { key: 'soda', icon: 'bottle' }, { key: 'juice', icon: 'bottle' },
  { key: 'biscuits', icon: 'bag' }, { key: 'chocolate', icon: 'bag' }, { key: 'bleach', icon: 'bottle' }, { key: 'soap', icon: 'carton' },
  { key: 'detergent', icon: 'bag' }, { key: 'tissues', icon: 'bag' },
] as const satisfies readonly { key: string; icon: IconKey }[];
