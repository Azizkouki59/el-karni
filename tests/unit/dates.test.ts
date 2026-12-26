import { describe, expect, it } from 'vitest';
import { daysAgo, formatDay, formatLongDate } from '../../src/domain/dates';

const now = new Date(2026, 11, 26, 9, 0);

describe('dates', () => {
  it('names the header date', () => {
    expect(formatLongDate(now)).toBe('السبت 26 ديسمبر');
  });
  it.each([
    [new Date(2026, 11, 26, 0, 5), 'اليوم'],
    [new Date(2026, 11, 25, 23, 59), 'البارح'],
    [new Date(2026, 11, 23, 12, 0), 'الاربعاء'],
    [new Date(2026, 11, 20, 12, 0), 'الاحد'],
    [new Date(2026, 11, 19, 12, 0), '19 ديسمبر'],
    [new Date(2025, 11, 26, 12, 0), '26 ديسمبر 2025'],
  ])('%s', (date, label) => {
    expect(formatDay(date.toISOString(), now)).toBe(label);
  });
  it('counts calendar days, not periods of 24 hours', () => {
    expect(daysAgo(new Date(2026, 11, 25, 23, 0).toISOString(), now)).toBe(1);
  });
});
