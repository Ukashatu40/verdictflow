import { useId, type ReactNode } from 'react';
import styles from './Panel.module.css';

interface Props {
  title: string;
  /** What the numbers are, or where they come from. */
  note?: ReactNode;
  action?: ReactNode;
  /** Open: a list on the page itself, under a line. For what is less important than its neighbours. */
  open?: boolean;
  /** The content reaches the edges, as a table does. */
  flush?: boolean;
  className?: string | undefined;
  children: ReactNode;
}

export function Panel({ title, note, action, open, flush, className, children }: Props) {
  const id = useId();
  return (
    <section className={[styles.panel, open && styles.open, className].filter(Boolean).join(' ')} aria-labelledby={id}>
      <div className={styles.head}>
        <div className={styles.words}>
          <h2 id={id}>{title}</h2>
          {note && <p className={styles.note}>{note}</p>}
        </div>
        {action}
      </div>
      <div className={flush ? `${styles.body} ${styles.flush}` : styles.body}>{children}</div>
    </section>
  );
}
