import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Pulled, Remote } from './engine';

/** Loaded only when an account is used, so the app opens fast without one. */

export type RemoteProblem = 'unreachable' | 'signed_out' | 'not_yours' | 'failed';

export class RemoteError extends Error {
  constructor(readonly problem: RemoteProblem) {
    super(problem);
    this.name = 'RemoteError';
  }
}

const TIMEOUT_MS = 60_000;

export const connect = (url: string, key: string, storageKey: string): SupabaseClient =>
  createClient(url, key, { auth: { flowType: 'pkce', storageKey } });

export function remoteFor(client: SupabaseClient, userId: string): Remote {
  const call = async (name: string, args: object): Promise<unknown> => {
    const { data, error, status } = await client.rpc(name, args).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
    if (!error) return data;
    if (status === 0) throw new RemoteError('unreachable');
    if (status === 401) throw new RemoteError('signed_out');
    throw new RemoteError(error.code === '42501' ? 'not_yours' : 'failed');
  };
  return {
    userId,
    pull: async (since) => readPulled((await call('pull_changes', { since })) as Pulled),
    push: async (changes) => void (await call('push_changes', { changes })),
  };
}

/** The server writes times its own way. On the phone they are compared as text. */
const time = (value: string) => new Date(value).toISOString();
const timeOrNull = (value: string | null) => (value === null ? null : time(value));

function readPulled({ shop, customer, entry, to_buy, next, more }: Pulled): Pulled {
  const edited = <T extends { created_at: string; updated_at: string }>(row: T): T => ({
    ...row, created_at: time(row.created_at), updated_at: time(row.updated_at),
  });
  return {
    shop: shop && edited(shop),
    customer: customer.map(edited),
    entry: entry.map((e) => ({ ...e, created_at: time(e.created_at) })),
    to_buy: to_buy.map((t) => ({ ...edited(t), bought_at: timeOrNull(t.bought_at) })),
    next,
    more,
  };
}
