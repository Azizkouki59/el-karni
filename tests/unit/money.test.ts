import { describe, expect, it } from 'vitest';
import { formatMoney, formatSigned, formatWhole, misreadMillimes, parseMoney } from '../../src/domain/money';

describe('formatMoney', () => {
  it.each([
    [43000, '43,000'],
    [7200, '7,200'],
    [950, '0,950'],
    [5, '0,005'],
    [0, '0,000'],
    [220650, '220,650'],
    [1234500, '1234,500'],
  ])('shows %i millimes as %s', (millimes, text) => {
    expect(formatMoney(millimes)).toBe(text);
  });

  it('refuses a fraction of a millime', () => {
    expect(() => formatMoney(0.5)).toThrow();
  });

  it('shows signs', () => {
    expect(formatSigned(4100)).toBe('+4,100');
    expect(formatSigned(-20000)).toBe('−20,000');
  });

  it('drops the decimals of a whole number of dinars only', () => {
    expect(formatWhole(100000)).toBe('100');
    expect(formatWhole(62500)).toBe('62,500');
  });
});

describe('parseMoney', () => {
  it.each([
    ['4,5', 4500],
    ['4.500', 4500],
    ['4,500', 4500],
    ['20', 20000],
    ['0,07', 70],
    [',700', 700],
    ['5,', 5000],
    [' 12,350 ', 12350],
    ['٤,٥', 4500],
    ['4٫5', 4500],
    // 0.1 + 0.2 style traps: these are inexact as floating point.
    ['1,005', 1005],
    ['8,325', 8325],
    ['1234567,891', 1234567891],
  ])('reads %s as %i millimes', (text, millimes) => {
    expect(parseMoney(text)).toBe(millimes);
  });

  it.each(['', ' ', ',', 'abc', '1,2,3', '-5', '1,2345', '12345678', '1e3', '4 500 د'])('refuses %j', (text) => {
    expect(parseMoney(text)).toBeNull();
  });
});

describe('misreadMillimes', () => {
  it('offers the millime reading of a large number typed without a comma', () => {
    expect(misreadMillimes('4500', 1000)).toBe(4500);
    expect(misreadMillimes('700', 100)).toBe(700);
  });

  it('stays quiet when the amount is clear', () => {
    expect(misreadMillimes('4,500', 1000)).toBeNull();
    expect(misreadMillimes('4500,000', 1000)).toBeNull();
    expect(misreadMillimes('20', 1000)).toBeNull();
    expect(misreadMillimes('700', 1000)).toBeNull();
  });
});
