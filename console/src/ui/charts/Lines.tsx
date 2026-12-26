import { useId, useState, type PointerEvent, type ReactNode } from 'react';
import { DataTable } from './DataTable';
import styles from './Lines.module.css';
import { apart, smooth } from './smooth';
import { ticks } from './ticks';
import { Tip } from './Tip';

export interface Series {
  id: string;
  name: string;
  /** A colour of tokens.css, for example var(--approve). */
  colour: string;
  icon: ReactNode;
}

export interface Point {
  id: string;
  /** In the tooltip and in the table. */
  name: string;
  /** Under the axis. Leave it out where there is no room. */
  tick?: string | undefined;
  /** By the id of the series. */
  values: Readonly<Record<string, number>>;
}

interface Props {
  series: readonly Series[];
  points: readonly Point[];
  unit?: '%';
  /** The name of the horizontal axis. With it the chart has a table. */
  axis?: string;
  /** Under the chart. */
  caption?: ReactNode;
  /** The last point is now: its values stand beside the lines. */
  ends?: boolean;
  /** Each new last point draws the eye once. */
  live?: boolean;
}

/** Several soft lines on one scale. Each can be switched off, and the scale then fits what is left: small lines grow when the large one is gone. */
export function Lines({ series, points, unit, axis, caption, ends = false, live = false }: Props) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const last = points.at(-1);
  if (points.length < 2 || !last) return <p className={styles.few}>The trend appears after a few more payments.</p>;

  const visible = series.filter((s) => !hidden.has(s.id));
  const shown = visible.length > 0 ? visible : series; // what was left may be gone from the data
  const of = (p: Point, s: Series) => p.values[s.id] ?? 0;
  const text = (v: number) => `${v.toFixed(0)}${unit ?? ''}`;
  const scale = ticks(Math.max(...points.flatMap((p) => shown.map((s) => of(p, s)))), 5);
  const top = scale.at(-1) ?? 1;
  const x = (i: number) => (100 * i) / (points.length - 1);
  const y = (v: number) => 100 - (100 * v) / top;
  const labels = apart(shown.map((s) => y(of(last, s))), 8, 100);
  const point = active === null ? undefined : points[active];

  const toggle = (which: string) => {
    const next = new Set(hidden);
    if (!next.delete(which)) next.add(which);
    setHidden(series.every((s) => next.has(s.id)) ? new Set() : next); // an empty chart helps nobody
  };
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = Math.round(((e.clientX - box.left) / box.width) * (points.length - 1));
    setActive(Math.min(points.length - 1, Math.max(0, at)));
  };

  return (
    <figure className={styles.lines}>
      <ul className={styles.keys} aria-label="Lines of the chart">
        {series.map((s) => (
          <li key={s.id}>
            <button type="button" aria-pressed={shown.includes(s)} onClick={() => toggle(s.id)} style={{ '--mark-colour': s.colour } as React.CSSProperties}>
              {s.icon}
              {s.name}
            </button>
          </li>
        ))}
      </ul>
      {ends && <p className="visually-hidden">Now: {series.map((s) => `${s.name} ${text(of(last, s))}`).join(', ')}.</p>}
      <div className={styles.plot} data-ends={ends || undefined} data-ticks={points.some((p) => p.tick !== undefined) || undefined} aria-hidden="true" onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)}>
        {scale.map((t) => (
          <div key={t} className={styles.line} style={{ bottom: `${(100 * t) / top}%` }}>
            <span>
              {t}
              {unit}
            </span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            {shown.map((s) => (
              <linearGradient key={s.id} id={`${id}${s.id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={Math.min(99, y(Math.max(...points.map((p) => of(p, s)))))} y2="100">
                <stop offset="0" stopColor={s.colour} stopOpacity="0.3" />
                <stop offset="1" stopColor={s.colour} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {shown.map((s) => {
            const path = smooth(points.map((p, i) => ({ x: x(i), y: y(of(p, s)) })));
            return (
              <g key={s.id}>
                <path d={`${path}L100 100L0 100Z`} fill={`url(#${id}${s.id})`} />
                <path d={path} className={styles.stroke} stroke={s.colour} />
              </g>
            );
          })}
        </svg>
        {points.map((p, i) => p.tick !== undefined && (
          <span key={p.id} className={styles.tick} style={{ left: `${x(i)}%` }}>
            {p.tick}
          </span>
        ))}
        {point && active !== null && <div className={styles.cross} style={{ left: `${x(active)}%` }} />}
        {shown.map((s, i) => (
          <div key={s.id} style={{ '--mark-colour': s.colour } as React.CSSProperties}>
            {ends && <i className={styles.dot} key={last.id} data-live={live || undefined} style={{ left: '100%', top: `${y(of(last, s))}%` }} />}
            {point && active !== null && <i className={styles.dot} style={{ left: `${x(active)}%`, top: `${y(of(point, s))}%` }} />}
            {ends && of(last, s) >= 0.5 && (
              <span className={styles.now} style={{ top: `${labels[i]}%` }}>
                {text(of(last, s))}
              </span>
            )}
          </div>
        ))}
        {point && active !== null && <Tip at={x(active) / 100} title={point.name} rows={shown.map((s) => ({ colour: s.colour, name: s.name, value: text(of(point, s)) }))} />}
      </div>
      {caption && <figcaption>{caption}</figcaption>}
      {axis && <DataTable head={[axis, ...series.map((s) => s.name)]} rows={points.filter((p) => series.some((s) => of(p, s) > 0)).map((p) => ({ id: p.id, cells: [p.name, ...series.map((s) => text(of(p, s)))] }))} />}
    </figure>
  );
}
