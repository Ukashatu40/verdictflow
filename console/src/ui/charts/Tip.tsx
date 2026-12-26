import type { ReactNode } from 'react';
import type { Verdict } from '../../words/verdicts';
import styles from './Tip.module.css';

interface Row {
  verdict?: Verdict;
  /** Instead of a verdict. */
  colour?: string;
  name: string;
  value: ReactNode;
}

/** What a mark stands for, beside the mark. {@code at} is its place from left to right, 0 to 1; the box opens to the roomier side. */
export function Tip({ at, title, rows }: { at: number; title: string; rows: readonly Row[] }) {
  return (
    <div className={styles.tip} style={at < 0.5 ? { left: `calc(${100 * at}% + 0.9rem)` } : { right: `calc(${100 - 100 * at}% + 0.9rem)` }}>
      <p className={styles.title}>{title}</p>
      {rows.map((r) => (
        <p key={r.name}>
          {(r.verdict ?? r.colour) && <i style={{ background: r.colour ?? `var(--${r.verdict})` }} />}
          {r.name}
          <strong>{r.value}</strong>
        </p>
      ))}
    </div>
  );
}
