import type { Customer, IsoTime, ToBuy } from './types';

/**
 * The time to write on an edited record. Always later than the edit before it, even if
 * the phone's clock was set back, because the latest edit wins when phones disagree.
 */
export function nextTime(previous: IsoTime, now = new Date()): IsoTime {
  const time = now.toISOString();
  return time > previous ? time : new Date(Date.parse(previous) + 1).toISOString();
}

/** The latest edit of a record that can change. */
export function latest<T extends { updated_at: IsoTime }>(mine: T | undefined, theirs: T): T {
  return mine && mine.updated_at >= theirs.updated_at ? mine : theirs;
}

/** As above, but personal details erased on one phone never come back from another. */
export function latestCustomer(mine: Customer | undefined, theirs: Customer): Customer {
  const winner = latest(mine, theirs);
  if (!mine || winner.name === '' || (mine.name !== '' && theirs.name !== '')) return winner;
  const erased = { ...winner, name: '', phone: null, archived: true };
  // The server already erases by itself. Only an erasure it has not seen must be sent.
  return theirs.name === '' ? erased : { ...erased, updated_at: nextTime(theirs.updated_at, new Date(mine.updated_at)) };
}

/**
 * What ran out, oldest first, and what was bought, latest first. Two phones may have
 * added the same name, so a name counts once: missing if any of its records is.
 */
export function listToBuy(items: readonly ToBuy[]): { missing: ToBuy[]; bought: ToBuy[] } {
  const byName = new Map<string, ToBuy>();
  for (const item of items) {
    if (item.removed) continue;
    const known = byName.get(item.name);
    if (!known || (known.bought_at !== null && item.bought_at === null)) byName.set(item.name, item);
  }
  const list = [...byName.values()];
  return {
    missing: list.filter((t) => t.bought_at === null).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    bought: list.filter((t) => t.bought_at !== null).sort((a, b) => b.bought_at!.localeCompare(a.bought_at!)),
  };
}
