import { useState } from 'react';
import { Link } from 'react-router';
import { number } from '../../words/money';
import { VERDICT_WORDS } from '../../words/verdicts';
import { dots, MAP, placeOf } from './nigeria';
import { Tip } from './Tip';
import styles from './TownMap.module.css';

export interface Town {
  name: string;
  payments: number;
  declined: number;
}

const LARGEST = 3.6;
/** All dots in one path: a line of no length with round ends is a dot. */
const LAND = dots.map((d) => `M${d.x} ${d.y}h0`).join('');

/** Payments per town: the area of the disc counts all, the area of the inner one the declined. Largest first, so small ones stay on top. */
export function TownMap({ towns, listed = 5 }: { towns: readonly Town[]; listed?: number }) {
  const [active, setActive] = useState<string | null>(null);
  const most = Math.max(...towns.map((t) => t.payments), 1);
  const radius = (n: number) => LARGEST * Math.sqrt(n / most);
  const shown = towns.find((t) => t.name === active);
  const at = shown && placeOf(shown.name);
  return (
    <div className={styles.map}>
      <div className={styles.field} aria-hidden="true" onPointerLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`}>
          <path d={LAND} className={styles.land} />
          {towns.map((t) => {
            const p = placeOf(t.name);
            return (
              p && (
                <g key={t.name} transform={`translate(${p.x} ${p.y})`} data-on={t.name === active || undefined} className={styles.town} onPointerEnter={() => setActive(t.name)}>
                  <circle r={radius(t.payments) + 0.9} className={styles.halo} />
                  <circle r={Math.max(radius(t.payments), 0.45)} className={styles.all} />
                  {t.declined > 0 && <circle r={Math.max(radius(t.declined), 0.35)} className={styles.declined} />}
                </g>
              )
            );
          })}
        </svg>
        {shown && at && (
          <Tip
            at={at.x / MAP.width}
            title={shown.name}
            rows={[
              { name: 'Payments', value: number(shown.payments) },
              { verdict: 'decline', name: VERDICT_WORDS.decline.done, value: number(shown.declined) },
            ]}
          />
        )}
      </div>
      <table className={styles.list}>
        <thead>
          <tr>
            <th scope="col">Town</th>
            <th scope="col">
              <i data-kind="all" aria-hidden="true" />
              Payments
            </th>
            <th scope="col">
              <i data-kind="declined" aria-hidden="true" />
              Declined
            </th>
          </tr>
        </thead>
        <tbody>
          {towns.slice(0, listed).map((t) => (
            <tr key={t.name} data-on={t.name === active || undefined} onPointerEnter={() => setActive(t.name)} onPointerLeave={() => setActive(null)}>
              <th scope="row">
                <Link to={`/live?q=${encodeURIComponent(t.name)}`}>{t.name}</Link>
              </th>
              <td>{number(t.payments)}</td>
              <td data-none={t.declined === 0 || undefined}>{number(t.declined)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
