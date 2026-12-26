import { useState } from 'react';
import { Link } from 'react-router';
import { number } from '../../words/money';
import { VERDICT_WORDS, VERDICTS, type Verdict } from '../../words/verdicts';
import { VERDICT_ICONS } from '../Badge';
import { arc, around } from './arc';
import styles from './Donut.module.css';

/** Shares of one whole. The table beside it says the same in numbers, and each line leads to its payments. */
export function Donut({ counts, unit, to }: { counts: Record<Verdict, number>; unit: string; to: (verdict: Verdict) => string }) {
  const [active, setActive] = useState<Verdict | null>(null);
  const all = VERDICTS.reduce((sum, v) => sum + counts[v], 0);
  const pieces = around(VERDICTS.map((v) => counts[v]), 0.012);
  const share = (v: Verdict) => (all === 0 ? 0 : (100 * counts[v]) / all);
  return (
    <div className={styles.box}>
      <div className={styles.donut}>
        <div className={styles.ring} aria-hidden="true">
          <svg viewBox="-60 -60 120 120">
            <circle r={47} className={styles.track} />
            {VERDICTS.map((v, i) => {
              const p = pieces[i];
              return p && <path key={v} d={arc(47, p.from, p.to)} stroke={`var(--${v})`} data-on={v === active || undefined} onPointerEnter={() => setActive(v)} onPointerLeave={() => setActive(null)} />;
            })}
            {Array.from({ length: 40 }, (_, i) => (
              <path key={i} d={arc(35.5, i / 40, i / 40 + 0.004)} className={styles.tick} />
            ))}
          </svg>
          <p>
            <strong>{active ? `${share(active).toFixed(0)}%` : number(all)}</strong>
            <span>{active ? VERDICT_WORDS[active].done : unit}</span>
          </p>
        </div>
        <ul className={styles.list}>
          {VERDICTS.map((v) => {
            const Icon = VERDICT_ICONS[v];
            return (
              <li key={v}>
                <Link to={to(v)} onPointerEnter={() => setActive(v)} onPointerLeave={() => setActive(null)} data-on={v === active || undefined}>
                  <Icon size={14} strokeWidth={2.5} color={`var(--${v}-ink)`} aria-hidden="true" />
                  <span>{VERDICT_WORDS[v].done}</span>
                  <strong>{number(counts[v])}</strong>
                  <small>{share(v) > 0 && share(v) < 1 ? 'under 1' : share(v).toFixed(0)}%</small>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
