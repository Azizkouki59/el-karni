import { useSyncExternalStore } from 'react';

export type Route =
  | { screen: 'customers' }
  | { screen: 'customer'; id: string }
  | { screen: 'credit'; id: string }
  | { screen: 'payment'; id: string }
  | { screen: 'new-customer' }
  | { screen: 'edit-customer'; id: string }
  | { screen: 'stock' }
  | { screen: 'product'; id: string | null }
  | { screen: 'today' }
  | { screen: 'settings' };

/** A message shown once, on the screen reached after an action. */
export interface Notice {
  text: string;
  /** The entry that "undo" would reverse. */
  undoEntryId?: string;
}

interface HistoryState {
  route: Route;
  /** Number of our screens below this one, so the phone's back button never leaves early. */
  depth: number;
}

const HOME: Route = { screen: 'customers' };

function readState(): HistoryState {
  const state = history.state as HistoryState | null;
  return state?.route ? state : { route: HOME, depth: 0 };
}

let current: { route: Route; depth: number; notice: Notice | null } = { ...readState(), notice: null };
let afterPop: (() => void) | null = null;
let pendingNotice: Notice | null = null;
const listeners = new Set<() => void>();

function show(state: HistoryState, notice: Notice | null): void {
  current = { ...state, notice };
  listeners.forEach((listener) => listener());
}

window.addEventListener('popstate', () => {
  const next = afterPop;
  const notice = pendingNotice;
  afterPop = null;
  pendingNotice = null;
  if (next) next();
  else show(readState(), notice);
});

function push(route: Route): void {
  const state = { route, depth: current.depth + 1 };
  history.pushState(state, '');
  show(state, null);
}

/** Swaps the current screen, so "back" skips it. */
export function replaceWith(route: Route, notice: Notice | null = null): void {
  const state = { route, depth: current.depth };
  history.replaceState(state, '');
  show(state, notice);
}

export function open(route: Route): void {
  push(route);
}

export function goBack(notice: Notice | null = null): void {
  if (current.depth === 0) return replaceWith(HOME, notice);
  pendingNotice = notice;
  history.back();
}

/** Tabs: the credit list is always at the bottom, and "back" from another tab returns to it. */
export function openTab(route: Route): void {
  const target = route.screen === HOME.screen ? 0 : 1;
  const finish = () => {
    current = { ...current, ...readState() };
    if (target === 1 && current.depth === 0) push(route);
    else replaceWith(route);
  };
  const steps = current.depth - target;
  if (steps <= 0) return finish();
  afterPop = finish;
  history.go(-steps);
}

export function showNotice(notice: Notice | null): void {
  show(current, notice);
}

export function useNavigation() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
