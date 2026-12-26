import { type LimitUse, limitUse } from '../domain/limit';
import { formatMoney } from '../domain/money';
import type { Customer, Millimes } from '../domain/types';
import { S } from '../strings';

export interface CustomerView {
  name: string;
  /** For the star: the first letter after a title such as "أم" or "سي". */
  letter: string;
  use: LimitUse;
  tone: 'normal' | 'near' | 'over' | 'clear';
  balance: string;
  note: string;
}

const TITLES = /^(أم|سي|عم|خالتي|للا|الحاج|الحاجة) /;

export const customerName = (customer: Customer) => customer.name || S.customers.erased;

export function viewCustomer(customer: Customer, balance: Millimes): CustomerView {
  const name = customerName(customer);
  const use = limitUse(balance, customer.limit_millimes);
  const tone = use.status === 'normal' && balance === 0 ? 'clear' : use.status;
  return {
    name,
    letter: name.replace(TITLES, '').charAt(0),
    use,
    tone,
    balance: balance === 0 ? '0' : formatMoney(balance),
    note: { normal: S.currency, near: S.limit.near, over: S.limit.over, clear: S.limit.clear }[tone],
  };
}
