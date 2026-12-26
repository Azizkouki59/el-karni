import { toWesternDigits } from './digits';

const TUNISIA = '216';

/**
 * Returns the number in the form wa.me needs (country code, digits only), or null
 * when it is not valid. Eight digits alone are a Tunisian number.
 */
export function normalisePhone(typed: string): string | null {
  const compact = toWesternDigits(typed).replace(/[\s.()-]/g, '');
  const international = /^(?:\+|00)([1-9]\d{7,14})$/.exec(compact);
  if (international) return international[1]!;
  if (/^[1-9]\d{7}$/.test(compact)) return TUNISIA + compact;
  if (/^216\d{8}$/.test(compact)) return compact;
  return null;
}

/** Without a number, WhatsApp lets the owner choose the contact. */
export function whatsappLink(phone: string | null, message: string): string {
  return `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(message)}`;
}
