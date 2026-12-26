import type { Millimes } from './types';

export type LimitStatus = 'normal' | 'near' | 'over';

export interface LimitUse {
  status: LimitStatus;
  remaining: Millimes;
  excess: Millimes;
  /** 0 to 100, for the bar only. */
  percent: number;
}

/** Normal below 85%, near from 85% up to and including 100%, over above 100%. */
export function limitUse(balance: Millimes, limit: Millimes): LimitUse {
  const used = Math.max(0, balance);
  const over = used > limit;
  // Whole-number comparison: used / limit >= 85 / 100.
  const near = used > 0 && used * 100 >= limit * 85;
  return {
    status: over ? 'over' : near ? 'near' : 'normal',
    remaining: Math.max(0, limit - used),
    excess: Math.max(0, used - limit),
    percent: over ? 100 : limit === 0 ? 0 : Math.round((used * 100) / limit),
  };
}
