import { useState } from 'react';
import { VERDICT_WORDS, VERDICTS, type Verdict } from '../../words/verdicts';
import { DataTable } from './DataTable';
import { ticks } from './ticks';
import { Tip } from './Tip';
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
                {VERDICTS.map((v) => c.counts[v] > 0 && <div key={v} style={{ flexGrow: c.counts[v], backgroundColor: `var(--${v})` }} />)}
              </div>
              {c.tick !== undefined && <span className={styles.tick}>{c.tick}</span>}
            </div>
          ))}
        </div>
        {shown && active !== null && (
          <Tip at={(active + 0.5) / columns.length} title={shown.name} rows={used.toReversed().map((v) => ({ verdict: v, name: VERDICT_WORDS[v].done, value: shown.counts[v] }))} />
        )}
      </div>
      <DataTable head={[axis, ...used.map((v) => VERDICT_WORDS[v].done), unit]} rows={columns.filter(total).map((c) => ({ id: c.id, cells: [c.name, ...used.map((v) => c.counts[v]), total(c)] }))} />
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
