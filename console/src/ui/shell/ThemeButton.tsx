import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import styles from './Shell.module.css';

/** public/theme.js has set the theme before the first paint. */
export function ThemeButton() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme !== 'light');
  const toggle = () => {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // storage is blocked: the choice lasts until the page is closed
    }
    setDark(!dark);
  };
  const Icon = dark ? Sun : Moon;
  return (
    <button type="button" className={`${styles.icon} ${styles.theme}`} onClick={toggle} aria-label={dark ? 'Use light colours' : 'Use dark colours'}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}
