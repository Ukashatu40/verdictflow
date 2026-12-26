import { Link } from 'react-router';
import styles from './BarList.module.css';

export interface Bar {
  id: string;
  name: string;
  /** Before the name, in the type of references. */
  code?: string;
  value: number;
  to?: string;
}

/** Ranked counts. One colour: the length says it all. */
export function BarList({ bars }: { bars: readonly Bar[] }) {
  const most = Math.max(...bars.map((b) => b.value), 1);
  return (
    <ol className={styles.list}>
      {bars.map((b) => (
        <li key={b.id}>
          <span className={styles.name}>
            {b.code && <span className="mono">{b.code}</span>}
            {b.to ? <Link to={b.to}>{b.name}</Link> : b.name}
          </span>
          <span className={styles.value}>{b.value}</span>
          <span className={styles.bar} style={{ width: `${(100 * b.value) / most}%` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
  );
}
