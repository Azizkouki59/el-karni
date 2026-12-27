import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { HAS_ACCOUNTS, SESSION_KEY, SUPABASE_KEY, SUPABASE_URL } from '../config';
import { db } from '../db/instance';
import type { Shop } from '../domain/types';
import { ChangedMeanwhile, type Remote, syncOnce, takeAccountShop } from './engine';
import type { RemoteProblem } from './remote';

/**
 * The owner's account, and when to sync: on opening the app, after each change, when the
 * internet or the app comes back, and again after a failure. Every credit is already
 * saved on the phone before any of this runs, and nothing here can block the screens.
 */

export type SyncState =
  | { kind: 'waiting' }
  | { kind: 'busy' }
  | { kind: 'saved' }
  | { kind: 'problem'; problem: Exclude<RemoteProblem, 'signed_out'> }
  /** Signed in, but there is no shop yet: the owner still has to name it. */
  | { kind: 'no_shop' }
  | { kind: 'other_shop'; shop: Shop };

export type Account =
  /** This build has no accounts server. */
  | { status: 'none' }
  | { status: 'signed_out'; reason: 'never' | 'by_owner' | 'expired' | 'sign_in_failed' }
  | { status: 'signed_in'; email: string; sync: SyncState };

const AFTER_CHANGE_MS = 1500;
const RETRY_MS = 60_000;

let account: Account = HAS_ACCOUNTS ? { status: 'signed_out', reason: 'never' } : { status: 'none' };
let connection: Promise<{ client: SupabaseClient; remoteFor: (client: SupabaseClient, userId: string) => Remote }> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let runAgain = false;
const listeners = new Set<() => void>();

function set(next: Account): void {
  account = next;
  listeners.forEach((listener) => listener());
}

function setSync(sync: SyncState): void {
  if (account.status === 'signed_in') set({ ...account, sync });
}

export function useAccount(): Account {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => account,
  );
}

function connect() {
  connection ??= import('./remote').then((remote) => ({
    client: remote.connect(SUPABASE_URL, SUPABASE_KEY, SESSION_KEY),
    remoteFor: remote.remoteFor,
  }));
  // If the file could not be loaded, the next attempt asks for it again.
  connection.catch(() => { connection = null; });
  return connection;
}

/** The saved session, read without loading anything. Only to show who is signed in while offline. */
function savedEmail(): string | null {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as { user?: { email?: string } } | null;
    return session ? session.user?.email ?? '' : null;
  } catch {
    return null;
  }
}

/** Returns true when the owner has just come back from Google's page, signed in or not. */
export async function startAccounts(): Promise<boolean> {
  if (!HAS_ACCOUNTS) return false;
  const answer = new URLSearchParams(location.search);
  const cameBack = answer.has('code') || answer.has('error');
  const email = savedEmail();
  if (email !== null) set({ status: 'signed_in', email, sync: { kind: 'waiting' } });

  db.onChange = () => schedule(AFTER_CHANGE_MS);
  addEventListener('online', () => schedule(0));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') schedule(0);
  });

  if (cameBack) {
    const { client } = await connect();
    const { error } = await client.auth.initialize();
    // Takes Google's answer out of the address, so a reload does not repeat it.
    history.replaceState(history.state, '', location.pathname);
    const { data } = await client.auth.getSession();
    if (data.session) set({ status: 'signed_in', email: data.session.user.email ?? '', sync: { kind: 'waiting' } });
    else if (error || answer.has('error')) set({ status: 'signed_out', reason: 'sign_in_failed' });
  }
  schedule(0);
  return cameBack;
}

/** Leaves for Google's page. It comes back to this same address. */
export async function signIn(): Promise<void> {
  const { client } = await connect();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${location.origin}/`, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

/** Stops the sync. The shop's data stays on the phone. */
export async function signOut(): Promise<void> {
  const { client } = await connect();
  clearTimeout(timer);
  await running;
  // "local": other phones of the same owner stay signed in.
  await client.auth.signOut({ scope: 'local' });
  localStorage.removeItem(SESSION_KEY);
  set({ status: 'signed_out', reason: 'by_owner' });
}

/** The owner chose the account's shop over the one on this phone. */
export async function takeShopFromAccount(): Promise<void> {
  const { client, remoteFor } = await connect();
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error('no session');
  await takeAccountShop(db, remoteFor(client, data.session.user.id));
  await syncNow();
}

export function schedule(delay: number): void {
  if (account.status !== 'signed_in') return;
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), delay);
}

/** One sync at a time. A change made during a sync is sent by the next one. */
export async function syncNow(): Promise<void> {
  if (account.status !== 'signed_in') return;
  if (running) {
    runAgain = true;
    return running;
  }
  running = sync().finally(() => {
    running = null;
    if (runAgain) schedule(0);
    runAgain = false;
  });
  return running;
}

async function sync(): Promise<void> {
  setSync({ kind: 'busy' });
  try {
    const { client, remoteFor } = await connect();
    const { data } = await client.auth.getSession();
    if (!data.session) {
      // Without internet the session cannot be renewed, but it is still there.
      if (savedEmail() === null) set({ status: 'signed_out', reason: 'expired' });
      else fail('unreachable');
      return;
    }
    const outcome = await syncOnce(db, remoteFor(client, data.session.user.id));
    setSync(outcome.kind === 'done' ? { kind: 'saved' } : outcome);
  } catch (error) {
    if (error instanceof ChangedMeanwhile) return schedule(0);
    const problem = (error as { problem?: RemoteProblem }).problem ?? (navigator.onLine ? 'failed' : 'unreachable');
    if (problem === 'signed_out') {
      localStorage.removeItem(SESSION_KEY);
      set({ status: 'signed_out', reason: 'expired' });
    } else fail(problem);
  }
}

function fail(problem: Exclude<RemoteProblem, 'signed_out'>): void {
  setSync({ kind: 'problem', problem });
  schedule(RETRY_MS);
}
