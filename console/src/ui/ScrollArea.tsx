import type { ReactNode } from 'react';
import styles from './ScrollArea.module.css';

/** A wide table on a narrow screen. It takes the focus, because a keyboard can only scroll what has it. */
export function ScrollArea({ name, children }: { name: string; children: ReactNode }) {
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className={styles.scroll} tabIndex={0} role="group" aria-label={name}>
      {children}
    </div>
  );
}
