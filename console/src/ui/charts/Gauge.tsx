import { arc } from './arc';
import styles from './Gauge.module.css';

const BARS = 56;
const START = -0.35;
const SWEEP = 0.7;

/** One share as an open ring of fine bars. The number in the middle is the statement. */
export function Gauge({ share, colour }: { share: number; colour: string }) {
  return (
    <div className={styles.gauge}>
      <svg viewBox="-60 -58 120 104" aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => {
          const from = START + (SWEEP * i) / BARS;
          return <path key={i} d={arc(48, from, from + (0.5 * SWEEP) / BARS)} stroke={(i + 0.5) / BARS <= share ? colour : 'var(--line-strong)'} />;
        })}
      </svg>
      <p>{(100 * share).toFixed(1)}%</p>
    </div>
  );
}
