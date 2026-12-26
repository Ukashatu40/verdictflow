import { Link } from 'react-router';
import type { Severity } from '../../api/types';
import { Level } from '../Badge';
import styles from './BarList.module.css';

export interface Bar {
  id: string;
  name: string;
  /** Before the name, in the type of references. */
  code?: string;
  value: number;
  level?: Severity | undefined;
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
          {b.level && <Level level={b.level} />}
          <span className={styles.value}>{b.value}</span>
          <span className={styles.bar} aria-hidden="true">
            <span style={{ width: `${(100 * b.value) / most}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
