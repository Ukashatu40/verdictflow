import { useState } from 'react';
import { number } from '../../words/money';
import styles from './AreaLine.module.css';
import { ticks } from './ticks';
import { Tip } from './Tip';

export interface Moment {
  id: string;
  name: string;
  tick?: string | undefined;
  value: number;
  /** A part of the value, drawn below it. */
  part: number;
}

/** A total over time and one part of it. Both count the same thing, so they share the axis. */
export function AreaLine({ moments, value, part }: { moments: readonly Moment[]; value: string; part: string }) {
  const [active, setActive] = useState<number | null>(null);
  const scale = ticks(Math.max(...moments.map((m) => m.value), 0));
  const top = scale.at(-1) ?? 1;
  const x = (i: number) => (100 * (i + 0.5)) / moments.length;
  const y = (v: number) => 100 - (100 * v) / top;
  const line = (pick: (m: Moment) => number) => `M${moments.map((m, i) => `${x(i)} ${y(pick(m))}`).join('L')}`;
  const area = (pick: (m: Moment) => number) => `${line(pick)}L${x(moments.length - 1)} 100L${x(0)} 100Z`;
  const shown = active === null ? undefined : moments[active];
  return (
    <figure className={styles.chart}>
      <ul className={styles.legend}>
        <li>
          <i data-kind="value" aria-hidden="true" />
          {value}
        </li>
        <li>
          <i data-kind="part" aria-hidden="true" />
          {part}
        </li>
      </ul>
      <div className={styles.plot} aria-hidden="true" onPointerLeave={() => setActive(null)}>
        {scale.map((t) => (
          <div key={t} className={styles.line} style={{ bottom: `${(100 * t) / top}%` }}>
            <span>{number(t)}</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="area-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--ice)" stopOpacity="0.32" />
              <stop offset="1" stopColor="var(--ice)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area((m) => m.value)} fill="url(#area-fill)" />
          <path d={line((m) => m.value)} className={styles.stroke} />
          <path d={line((m) => m.part)} className={styles.stroke} data-part="" />
        </svg>
        {moments.map((m, i) => (
          <div key={m.id} className={styles.slot} data-active={i === active || undefined} style={{ left: `${(100 * i) / moments.length}%`, width: `${100 / moments.length}%` }} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
            <i style={{ top: `${y(m.value)}%` }} />
            {m.part > 0 && <i data-part="" style={{ top: `${y(m.part)}%` }} />}
            {m.tick !== undefined && <span>{m.tick}</span>}
          </div>
        ))}
        {shown && active !== null && (
          <Tip
            at={x(active) / 100}
            title={shown.name}
            rows={[
              { name: value, value: number(shown.value) },
              { verdict: 'decline', name: part, value: number(shown.part) },
            ]}
          />
        )}
      </div>
      <details className={styles.table}>
        <summary>Show as a table</summary>
        <div>
          <table>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col">{value}</th>
                <th scope="col">{part}</th>
              </tr>
            </thead>
            <tbody>
              {moments
                .filter((m) => m.value > 0)
                .map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td>{number(m.value)}</td>
                    <td>{number(m.part)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
