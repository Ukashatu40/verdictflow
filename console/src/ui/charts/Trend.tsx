import { useId, useState, type PointerEvent } from 'react';
import { clock } from '../../words/time';
import { VERDICT_WORDS, VERDICTS, type Verdict } from '../../words/verdicts';
import { VERDICT_ICONS } from '../Badge';
import { BEATS } from './Pulse';
import { apart, smooth } from './smooth';
import { ticks } from './ticks';
import { Tip } from './Tip';
import styles from './Trend.module.css';

export interface Mix {
  id: string;
  time: string;
  /** In percent. */
  shares: Record<Verdict, number>;
}

/**
 * How the verdicts move against each other: each point is the share among the last payments up to it, where the newest count most. A verdict can be switched
 * off, and the scale then fits what is left. Without the approvals the few others fill the field.
 */
export function Trend({ points, live }: { points: readonly Mix[]; live: boolean }) {
  const [hidden, setHidden] = useState<ReadonlySet<Verdict>>(new Set());
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const last = points.at(-1);
  if (points.length < 2 || !last) return <p className={styles.few}>The trend appears after a few more payments.</p>;

  const shown = VERDICTS.filter((v) => !hidden.has(v));
  const scale = ticks(Math.max(...points.flatMap((p) => shown.map((v) => p.shares[v]))), 5);
  const top = scale.at(-1) ?? 100;
  const x = (i: number) => (100 * i) / (points.length - 1);
  const y = (share: number) => 100 - (100 * share) / top;
  const labels = apart(shown.map((v) => y(last.shares[v])), 8, 100);
  const point = active === null ? undefined : points[active];

  const toggle = (verdict: Verdict) => {
    const next = new Set(hidden);
    if (!next.delete(verdict)) next.add(verdict);
    setHidden(next.size === VERDICTS.length ? new Set() : next); // an empty chart helps nobody
  };
  const follow = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = Math.round(((e.clientX - box.left) / box.width) * (points.length - 1));
    setActive(Math.min(points.length - 1, Math.max(0, at)));
  };

  return (
    <figure className={styles.trend}>
      <ul className={styles.keys} aria-label="Lines of the chart">
        {VERDICTS.map((v) => {
          const Icon = VERDICT_ICONS[v];
          return (
            <li key={v}>
              <button type="button" aria-pressed={!hidden.has(v)} onClick={() => toggle(v)} style={{ '--mark-colour': `var(--${v})` } as React.CSSProperties}>
                <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
                {VERDICT_WORDS[v].done}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="visually-hidden">Now: {VERDICTS.map((v) => `${VERDICT_WORDS[v].done} ${last.shares[v].toFixed(0)}%`).join(', ')}.</p>
      <div className={styles.plot} aria-hidden="true" onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)}>
        {scale.map((t) => (
          <div key={t} className={styles.line} style={{ bottom: `${(100 * t) / top}%` }}>
            <span>{t}%</span>
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            {shown.map((v) => (
              <linearGradient key={v} id={`${id}${v}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(Math.max(...points.map((p) => p.shares[v])))} y2="100">
                <stop offset="0" stopColor={`var(--${v})`} stopOpacity="0.3" />
                <stop offset="1" stopColor={`var(--${v})`} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>
          {shown.map((v) => {
            const path = smooth(points.map((p, i) => ({ x: x(i), y: y(p.shares[v]) })));
            return (
              <g key={v}>
                <path d={`${path}L100 100L0 100Z`} fill={`url(#${id}${v})`} />
                <path d={path} className={styles.stroke} stroke={`var(--${v})`} />
              </g>
            );
          })}
        </svg>
        {point && active !== null && <div className={styles.cross} style={{ left: `${x(active)}%` }} />}
        {shown.map((v, i) => (
          <div key={v} style={{ '--mark-colour': `var(--${v})` } as React.CSSProperties}>
            <i className={styles.dot} key={last.id} data-live={live || undefined} style={{ left: '100%', top: `${y(last.shares[v])}%` }} />
            {point && active !== null && <i className={styles.dot} data-active="" style={{ left: `${x(active)}%`, top: `${y(point.shares[v])}%` }} />}
            {last.shares[v] >= 0.5 && (
              <span className={styles.now} style={{ top: `${labels[i]}%` }}>
                {last.shares[v].toFixed(0)}%
              </span>
            )}
          </div>
        ))}
        {point && active !== null && <Tip at={x(active) / 100} title={`Up to ${clock(point.time)}`} rows={shown.map((v) => ({ verdict: v, name: VERDICT_WORDS[v].done, value: `${point.shares[v].toFixed(0)}%` }))} />}
      </div>
      <figcaption>
        <span>{clock(points[0]?.time ?? '')}</span>
        <span>Share of the last {WINDOW} payments, the newest count most</span>
        <span>{clock(last.time)}</span>
      </figcaption>
    </figure>
  );
}

/** Large enough that one payment is a step and not a jump, small enough that an attack shows. */
export const WINDOW = 30;
export const POINTS = BEATS;
