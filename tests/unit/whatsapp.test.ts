import { describe, expect, it } from 'vitest';
import { normalisePhone, whatsappLink } from '../../src/domain/whatsapp';

describe('phone numbers', () => {
  it.each([
    ['20 123 456', '21620123456'],
    ['+216 20123456', '21620123456'],
    ['0021620123456', '21620123456'],
    ['21620123456', '21620123456'],
    ['+33 6 12 34 56 78', '33612345678'],
    ['٢٠١٢٣٤٥٦', '21620123456'],
  ])('%s', (typed, saved) => expect(normalisePhone(typed)).toBe(saved));

  it.each(['1234', '0612345678', 'abc', '2012345a'])('refuses %s', (typed) => expect(normalisePhone(typed)).toBeNull());
});

describe('reminder link', () => {
  it('uses the saved number, or lets the owner choose the contact', () => {
    expect(whatsappLink('21620123456', 'باقي 5')).toBe(`https://wa.me/21620123456?text=${encodeURIComponent('باقي 5')}`);
    expect(whatsappLink(null, 'x&y')).toBe('https://wa.me/?text=x%26y');
  });
});
