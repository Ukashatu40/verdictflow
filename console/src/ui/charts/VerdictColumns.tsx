import { useState } from 'react';
import { VERDICT_WORDS, VERDICTS, type Verdict } from '../../words/verdicts';
import { ticks } from './ticks';
import styles from './VerdictColumns.module.css';

export interface Column {
  id: string;
  /** In the tooltip and in the table. */
  name: string;
  /** Under the axis. Leave it out where there is no room. */
  tick?: string;
  counts: Record<Verdict, number>;
}

const total = (c: Column) => VERDICTS.reduce((sum, v) => sum + c.counts[v], 0);

/** Counts per verdict, stacked. The mildest verdict lies at the bottom, so the trouble is on top. */
export function VerdictColumns({ columns, axis, unit = 'Payments' }: { columns: readonly Column[]; axis: string; unit?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const scale = ticks(Math.max(...columns.map(total), 0));
  const top = scale.at(-1) ?? 1;
  const used = VERDICTS.filter((v) => columns.some((c) => c.counts[v] > 0));
  const shown = active === null ? undefined : columns[active];

  return (
    <figure className={styles.chart}>
      <Legend verdicts={used} />
      <div className={styles.plot} aria-hidden="true" onPointerLeave={() => setActive(null)}>
        {scale.map((t) => (
          <div key={t} className={styles.line} style={{ bottom: `${(100 * t) / top}%` }}>
            <span>{t}</span>
          </div>
        ))}
        <div className={styles.columns}>
          {columns.map((c, i) => (
            <div key={c.id} className={styles.slot} data-active={i === active || undefined} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              <div className={styles.stack} style={{ height: `${(100 * total(c)) / top}%` }}>
                {VERDICTS.map((v) => c.counts[v] > 0 && <div key={v} style={{ flexGrow: c.counts[v], background: `var(--${v})` }} />)}
              </div>
              {c.tick !== undefined && <span className={styles.tick}>{c.tick}</span>}
            </div>
          ))}
        </div>
        {shown && active !== null && (
          <div className={styles.tip} style={active < columns.length / 2 ? { left: `calc(${(100 * (active + 1)) / columns.length}% + 0.5rem)` } : { right: `calc(${100 - (100 * active) / columns.length}% + 0.5rem)` }}>
            <p>{shown.name}</p>
            {used.toReversed().map((v) => (
              <p key={v}>
                <i style={{ background: `var(--${v})` }} />
                {VERDICT_WORDS[v].done}
                <strong>{shown.counts[v]}</strong>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className={styles.table}>
        <summary>Show as a table</summary>
        <div>
          <table>
            <thead>
              <tr>
                <th scope="col">{axis}</th>
                {used.map((v) => (
                  <th key={v} scope="col">
                    {VERDICT_WORDS[v].done}
                  </th>
                ))}
                <th scope="col">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {columns.filter(total).map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.name}</th>
                  {used.map((v) => (
                    <td key={v}>{c.counts[v]}</td>
                  ))}
                  <td>{total(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

export function Legend({ verdicts }: { verdicts: readonly Verdict[] }) {
  return (
    <ul className={styles.legend}>
      {verdicts.map((v) => (
        <li key={v}>
          <i style={{ background: `var(--${v})` }} aria-hidden="true" />
          {VERDICT_WORDS[v].done}
        </li>
      ))}
    </ul>
  );
}
