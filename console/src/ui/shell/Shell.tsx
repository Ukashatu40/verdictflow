import { Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useCases } from '../../api/queries';
import { ConnectionState } from './ConnectionState';
import { EngineCard } from './EngineCard';
import { PLACES } from './nav';
import { PaymentSearch } from './PaymentSearch';
import { ThemeButton } from './ThemeButton';
import styles from './Shell.module.css';

const KEY = 'rail';

function useNarrowRail(): [boolean, () => void] {
  const [narrow, setNarrow] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'narrow';
    } catch {
      return false; // storage is blocked
    }
  });
  return [
    narrow,
    () => {
      setNarrow(!narrow);
      try {
        localStorage.setItem(KEY, narrow ? 'wide' : 'narrow');
      } catch {
        // the choice lasts until the page is closed
      }
    },
  ];
}

/**
 * A new screen starts at the top. Choosing another case or rule beside a list does not move the list, except on a small
 * screen, where the detail takes the place of the list.
 */
function useStartAtTop() {
  const { pathname } = useLocation();
  const last = useRef(pathname);
  useEffect(() => {
    const section = (path: string) => path.split('/')[1];
    const small = window.matchMedia('(max-width: 72rem)').matches;
    if (pathname !== last.current && (small || section(pathname) !== section(last.current))) window.scrollTo(0, 0);
    last.current = pathname;
  }, [pathname]);
}

export function Shell() {
  const [narrow, toggle] = useNarrowRail();
  const main = useRef<HTMLElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  useStartAtTop();

  return (
    <div className={styles.shell} data-narrow={narrow || undefined}>
      <button type="button" className={styles.skip} onClick={() => main.current?.focus()}>
        Skip to the content
      </button>
      <aside className={styles.rail}>
        <Brand />
        <Places />
        <EngineCard />
        <button type="button" className={styles.fold} onClick={toggle} aria-label={narrow ? 'Widen the menu' : 'Narrow the menu'}>
          {narrow ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          <span>Narrow the menu</span>
        </button>
      </aside>
      {/* The key closes the menu when it has led somewhere. */}
      <dialog key={pathname} ref={drawer} className={styles.drawer} aria-label="Menu" closedby="any">
        <div className={styles.drawerInner}>
          <div className={styles.drawerHead}>
            <Brand />
            <button type="button" className={styles.icon} onClick={() => drawer.current?.close()} aria-label="Close the menu">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <Places />
          <EngineCard />
        </div>
      </dialog>
      <div className={styles.stage}>
        <header className={styles.top}>
          <button type="button" className={`${styles.icon} ${styles.menu}`} onClick={() => drawer.current?.showModal()} aria-label="Open the menu">
            <Menu size={20} aria-hidden="true" />
          </button>
          <PaymentSearch />
          <div className={styles.state}>
            <span className={styles.environment} title="Banks, shops, people and payments are invented">
              Demo, invented data
            </span>
            <ConnectionState />
            <ThemeButton />
          </div>
        </header>
        <main ref={main} tabIndex={-1} className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className={styles.brand} aria-label="VerdictFlow, overview">
      <img src="./mark.svg" alt="" width="30" height="30" />
      <span>VerdictFlow</span>
    </Link>
  );
}

function Places() {
  const waiting = useCases().data?.filter((c) => c.status === 'open').length ?? 0;
  return (
    <nav aria-label="Console" className={styles.places}>
      {PLACES.map(({ group, places }) => (
        <div key={group} className={styles.group}>
          <p className={styles.groupName}>{group}</p>
          <ul>
            {places.map(({ to, name, icon: Icon }) => (
              <li key={to}>
                <NavLink to={to} end={to === '/'} className={styles.place} data-tip={name}>
                  <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span className={styles.name}>{name}</span>
                  {to === '/cases' && waiting > 0 && (
                    <span className={styles.badge}>
                      {waiting}
                      <span className="visually-hidden"> waiting</span>
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
