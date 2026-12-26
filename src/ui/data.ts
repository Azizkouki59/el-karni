import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/instance';
import { dayRange } from '../domain/dates';
import { balancesByCustomer } from '../domain/ledger';
import type { Customer, Entry, Millimes, ToBuy } from '../domain/types';

/** Live views of the database. Each returns undefined until its first answer. */

export const useShop = () => useLiveQuery(async () => (await db.shop.toCollection().first()) ?? null);

export interface CustomerRow {
  customer: Customer;
  balance: Millimes;
}

/** Active customers. Those who owe come first, then by most recent activity. */
export function useCustomerRows(): CustomerRow[] | undefined {
  return useLiveQuery(() =>
    db.transaction('r', db.customer, db.entry, async () => {
      const customers = (await db.customer.toArray()).filter((c) => !c.archived);
      const entries = await db.entry.toArray();
      const balances = balancesByCustomer(entries);
      const lastActivity = new Map<string, string>();
      for (const { customer_id, created_at } of entries) {
        if (created_at > (lastActivity.get(customer_id) ?? '')) lastActivity.set(customer_id, created_at);
      }
      const seen = (row: CustomerRow) => lastActivity.get(row.customer.id) ?? row.customer.created_at;
      return customers
        .map((customer) => ({ customer, balance: balances.get(customer.id) ?? 0 }))
        .sort((a, b) => Number(b.balance > 0) - Number(a.balance > 0) || seen(b).localeCompare(seen(a)));
    }),
  );
}

/** One customer with every entry, newest first. null when it does not exist. */
export function useCustomer(id: string): { customer: Customer; entries: Entry[] } | null | undefined {
  return useLiveQuery(
    () =>
      db.transaction('r', db.customer, db.entry, async () => {
        const customer = await db.customer.get(id);
        if (!customer) return null;
        const entries = await db.entry.where({ customer_id: id }).toArray();
        return { customer, entries: entries.sort((a, b) => b.created_at.localeCompare(a.created_at)) };
      }),
    [id],
  );
}

/** What ran out, oldest first, and what was bought, latest first. */
export function useToBuy(): { missing: ToBuy[]; bought: ToBuy[] } | undefined {
  return useLiveQuery(async () => {
    const items = await db.to_buy.toArray();
    return {
      missing: items.filter((t) => t.bought_at === null).sort((a, b) => a.created_at.localeCompare(b.created_at)),
      bought: items.filter((t) => t.bought_at !== null).sort((a, b) => b.bought_at!.localeCompare(a.bought_at!)),
    };
  });
}

/** Entries from the start of the given day on, which include any undo of them. */
export function useEntriesSince(day: Date): Entry[] | undefined {
  const { from } = dayRange(day);
  return useLiveQuery(() => db.entry.where('created_at').aboveOrEqual(from).toArray(), [from]);
}

export const useLastExport = () =>
  useLiveQuery(async () => {
    const first = await db.entry.orderBy('created_at').first();
    return { at: (await db.meta.get('last_export_at'))?.value ?? null, firstEntryAt: first?.created_at ?? null };
  });

/** The current time, refreshed when the app comes back to the front and every minute. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return now;
}
