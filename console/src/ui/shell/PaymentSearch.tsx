import { Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import styles from './Shell.module.css';

/** Opens the list of payments with this text as filter. "/" jumps here, as in many tools. */
export function PaymentSearch() {
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const jump = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, select, textarea, dialog');
      if (e.key !== '/' || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      field.current?.focus();
    };
    document.addEventListener('keydown', jump);
    return () => document.removeEventListener('keydown', jump);
  }, []);

  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(e) => {
        e.preventDefault();
        const text = field.current?.value.trim() ?? '';
        void navigate(text ? `/live?q=${encodeURIComponent(text)}` : '/live');
      }}
    >
      <Search size={16} aria-hidden="true" />
      <input ref={field} type="search" name="q" autoComplete="off" spellCheck={false} aria-label="Find a payment" placeholder="Find a payment: reference, shop, city or rule" />
      <kbd aria-hidden="true">/</kbd>
    </form>
  );
}
