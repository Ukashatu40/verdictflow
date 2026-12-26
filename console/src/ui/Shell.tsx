import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { ConnectionNotice } from './ConnectionNotice';
import styles from './Shell.module.css';
import { ThemeButton } from './ThemeButton';

export function Shell() {
  const { pathname } = useLocation();
  const onStories = pathname === '/' || pathname.startsWith('/stories/');
  return (
    <>
      <a className={styles.skip} href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Skip to the content
      </a>
      <header className={styles.gantry}>
        <div className={styles.board}>
          <Link to="/" className={styles.name} aria-label="VerdictFlow, home">
            VerdictFlow
          </Link>
          <nav aria-label="Main">
            <Link to="/" aria-current={onStories ? 'page' : undefined} className={onStories ? styles.here : undefined}>
              Stories
            </Link>
            <NavLink to="/live" className={({ isActive }) => (isActive ? styles.here : undefined)}>
              Live payments
            </NavLink>
          </nav>
          <ThemeButton />
        </div>
      </header>
      <ConnectionNotice />
      <main id="main" tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <p>
          A demo with invented people, banks and shops. It has no link with the CBN, NIBSS or any bank. <a href="https://github.com/Ukashatu40/verdictflow">Source code</a>
        </p>
      </footer>
    </>
  );
}
