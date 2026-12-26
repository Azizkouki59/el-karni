import { describe, expect, it } from 'vitest';
import { limitUse } from '../../src/domain/limit';

describe('limitUse (spec section 7)', () => {
  it('43,000 of 100: normal, 57,000 remaining', () => {
    expect(limitUse(43000, 100000)).toEqual({ status: 'normal', remaining: 57000, excess: 0, percent: 43 });
  });
  it('74,500 of 80: near the limit', () => {
    expect(limitUse(74500, 80000).status).toBe('near');
  });
  it('81,700 of 80: over by 1,700', () => {
    expect(limitUse(81700, 80000)).toMatchObject({ status: 'over', excess: 1700, remaining: 0, percent: 100 });
  });
  it('80,000 of 80: near, not over', () => {
    expect(limitUse(80000, 80000)).toMatchObject({ status: 'near', excess: 0, remaining: 0 });
  });
  it('switches exactly at 85% and just above 100%', () => {
    expect(limitUse(84999, 100000).status).toBe('normal');
    expect(limitUse(85000, 100000).status).toBe('near');
    expect(limitUse(100001, 100000)).toMatchObject({ status: 'over', excess: 1 });
  });
  it('is normal when nothing is owed, even with a limit of 0', () => {
    expect(limitUse(0, 0)).toEqual({ status: 'normal', remaining: 0, excess: 0, percent: 0 });
    expect(limitUse(100, 0)).toMatchObject({ status: 'over', excess: 100 });
  });
});
