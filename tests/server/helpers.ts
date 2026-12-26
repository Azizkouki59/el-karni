import 'fake-indexeddb/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ShopDb } from '../../src/db/db';
import type { Remote } from '../../src/sync/engine';
import { remoteFor } from '../../src/sync/remote';

const URL = process.env.SUPABASE_URL ?? 'http://localhost:54321';
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_local';
// These tests create accounts and data that are never removed.
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(URL)) throw new Error('Run these tests on a local Supabase only');

export const stranger = (): SupabaseClient => createClient(URL, KEY, { auth: { persistSession: false } });

export interface Owner {
  client: SupabaseClient;
  id: string;
  remote: Remote;
}

/** A new account. Owners sign in with Google; here a password stands in for it. */
export async function newOwner(): Promise<Owner> {
  const client = stranger();
  const { data, error } = await client.auth.signUp({ email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() });
  if (error || !data.user) throw error ?? new Error('no user');
  return { client, id: data.user.id, remote: remoteFor(client, data.user.id) };
}

export const newPhone = () => new ShopDb(`phone-${crypto.randomUUID()}`);

/** What the owner would see: every record that both phones should share. */
export async function contents(db: ShopDb) {
  const byId = <T extends { id: string }>(rows: T[]) => rows.sort((a, b) => a.id.localeCompare(b.id));
  return {
    shop: await db.shop.toArray(),
    customer: byId(await db.customer.toArray()),
    entry: byId(await db.entry.toArray()),
    to_buy: byId(await db.to_buy.toArray()),
  };
}
