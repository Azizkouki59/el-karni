import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { IS_TRIAL } from '../config';
import { S } from '../strings';
import { Icon, ICONS } from './icons';
import { goBack, openTab, type Route } from './navigation';

export interface Head {
  top: string;
  big: string;
  unit?: string;
  sub: string;
  /** The big text is a name of any length: keep it on one line. */
  isName?: boolean;
}

type Tab = 'customers' | 'stock' | 'today';

const TABS: { route: Route & { screen: Tab }; label: string; icon: string }[] = [
  { route: { screen: 'customers' }, label: S.nav.customers, icon: ICONS.book },
  { route: { screen: 'stock' }, label: S.nav.stock, icon: ICONS.box },
  { route: { screen: 'today' }, label: S.nav.today, icon: ICONS.sun },
];

/** Where each tab was scrolled to, so coming back from a customer keeps the place. */
const scrollPositions = new Map<string, number>();

interface Props {
  head: Head;
  back?: boolean;
  /** For screens where the owner types: a small header, so the keyboard leaves room for the fields. */
  compact?: boolean;
  /** Buttons at the end of the header's first line. */
  actions?: ReactNode;
  /** The tab to highlight. Without it there is no tab bar. */
  tab?: Tab;
  bar?: ReactNode;
  keepScroll?: string;
  children: ReactNode;
}

export function Screen({ head, back = false, compact = false, actions, tab, bar, keepScroll, children }: Props) {
  const body = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (keepScroll && body.current) body.current.scrollTop = scrollPositions.get(keepScroll) ?? 0;
  }, [keepScroll]);

  return (
    <div className="screen">
      <header className={compact ? 'head compact' : 'head'}>
        <Zellij />
        <div className="head-top">
          {back && (
            <button type="button" className="head-button" aria-label={S.back} onClick={() => goBack()}>
              <Icon path={ICONS.back} size={22} stroke={2.6} />
            </button>
          )}
          <div className="head-title">{head.top}</div>
          {/* On an inner screen that room goes to the customer's name. */}
          {IS_TRIAL && !back && <span className="trial">{S.trial}</span>}
          {actions}
        </div>
        <div className="head-main">
          <h1 className={head.isName ? 'name' : undefined}>{head.big}</h1>
          {head.unit && <div className="head-unit">{head.unit}</div>}
          {compact && <div className="head-sub">{head.sub}</div>}
        </div>
        {!compact && <div className="head-sub">{head.sub}</div>}
      </header>
      <Awning />
      <main
        ref={body}
        className="body"
        onScroll={keepScroll ? (e) => scrollPositions.set(keepScroll, e.currentTarget.scrollTop) : undefined}
      >
        {children}
      </main>
      {bar && <div className="bar">{bar}</div>}
      {tab && (
        <nav className="tabs" aria-label={S.nav.label}>
          {TABS.map(({ route, label, icon }) => (
            <button key={route.screen} type="button" aria-current={route.screen === tab ? 'page' : undefined} onClick={() => openTab(route)}>
              <Icon path={icon} />
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

function Zellij() {
  return (
    <svg className="zellij" aria-hidden="true" width="100%" height="100%">
      <defs>
        <pattern id="zellij" width="52" height="52" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.6">
            <rect x="13" y="13" width="26" height="26" />
            <rect x="13" y="13" width="26" height="26" transform="rotate(45 26 26)" />
            <path d="M0 26h7.6M44.4 26H52M26 0v7.6M26 44.4V52" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#zellij)" />
    </svg>
  );
}

function Awning() {
  return (
    <svg className="awning" aria-hidden="true" width="100%" height="30">
      <defs>
        <pattern id="awning" width="52" height="30" patternUnits="userSpaceOnUse">
          <path d="M0 0h26v13a13 13 0 0 1-26 0z" className="awning-yellow" />
          <path d="M26 0h26v13a13 13 0 0 1-26 0z" className="awning-blue" />
        </pattern>
      </defs>
      <rect width="100%" height="30" fill="url(#awning)" />
    </svg>
  );
}
