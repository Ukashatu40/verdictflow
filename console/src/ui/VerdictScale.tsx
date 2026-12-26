import type { ReactNode } from 'react';
import type { Decision } from '../api/types';
import { VERDICT_WORDS, verdictOf } from '../words/verdicts';
import { VERDICT_ICONS } from './Badge';
import { arc } from './charts/arc';
import { FULL, parts, zoneOf, zones, type Engine } from './scale';
import styles from './VerdictScale.module.css';

export const ENGINE_WORDS: Record<Engine, string> = { rules: 'Written rules', models: 'Machine learning', graph: 'Fraud graph' };

/** The dial is open at the bottom: 0 stands at the lower left, 1000 at the lower right. */
const START = -0.35;
const SWEEP = 0.7;
const turn = (score: number) => START + (SWEEP * Math.min(score, FULL)) / FULL;
const GAP = 0.004;
const at = (radius: number, score: number) => {
  const angle = 2 * Math.PI * (turn(score) - 0.25);
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
};

function Dial({ decision }: { decision: Decision }) {
  const score = decision.riskScore ?? 0;
  const verdict = verdictOf(decision.action);
  const all = zones(decision.thresholdProfileId);
  const inner = at(60, score);
  const outer = at(95, score);
  return (
    <div className={styles.dial} aria-hidden="true">
      <svg viewBox="-112 -108 224 190">
        {Array.from({ length: 41 }, (_, i) => {
          const a = at(57, i * 25);
          const b = at(i % 10 === 0 ? 50 : 53.5, i * 25);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={styles.tick} />;
        })}
        <path d={arc(71, turn(0), turn(FULL))} className={styles.track} />
        {parts(decision).map((p, i, engines) => {
          if (p.points <= 0) return null;
          const before = engines.slice(0, i).reduce((points, e) => points + e.points, 0);
          const from = turn(before);
          return <path key={p.engine} d={arc(71, from + GAP / 2, Math.max(turn(before + p.points) - GAP / 2, from + GAP))} className={styles.engine} stroke={`var(--${p.engine})`} pathLength={1} />;
        })}
        {all?.map((z) => (
          <g key={z.verdict}>
            <path d={arc(88, turn(z.from) + GAP / 2, turn(z.to) - GAP / 2)} className={styles.zone} stroke={`var(--${z.verdict})`} data-here={z.verdict === verdict || undefined} />
            {z.from > 0 && (
              <text {...at(101, z.from)} className={styles.limit}>
                {z.from}
              </text>
            )}
          </g>
        ))}
        <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} className={styles.needle} />
        <text y={8} className={styles.score}>
          {score}
        </text>
        <text y={33} className={styles.of}>
          of {FULL}
        </text>
      </svg>
    </div>
  );
}

/**
 * The centre of the product. The outer ring shows the limits of this kind of payment, and the inner one lays the points of the
 * three engines end to end: one sees who brought the payment to where it stands. {@code children}: facts for the free side.
 */
export function VerdictScale({ decision, compact, children }: { decision: Decision; compact?: boolean; children?: ReactNode }) {
  const score = decision.riskScore ?? 0;
  const verdict = verdictOf(decision.action);
  const Icon = VERDICT_ICONS[verdict];
  const all = zones(decision.thresholdProfileId);
  const engines = parts(decision);
  const most = Math.max(...engines.map((p) => p.points), 1);
  const stricter = all !== null && zoneOf(score, all) !== verdict;

  return (
    <section className={styles.scale} data-verdict={verdict} data-compact={compact || undefined} data-facts={children ? '' : undefined} aria-label="Decision">
      <Dial decision={decision} />
      <div className={styles.verdict}>
        <div className={styles.head}>
          <h2>
            <Icon size={compact ? 20 : 24} strokeWidth={2.4} aria-hidden="true" />
            {VERDICT_WORDS[verdict].done}
          </h2>
          <p className="visually-hidden">
            {score} of {FULL} risk points
          </p>
          <p className={styles.meaning}>{VERDICT_WORDS[verdict].meaning}</p>
        </div>
        <dl className={styles.engines}>
          {engines.map((p) => (
            <div key={p.engine}>
              <dt>{ENGINE_WORDS[p.engine]}</dt>
              <dd>{p.answered ? `${p.points} ${p.points === 1 ? 'point' : 'points'}` : 'did not answer'}</dd>
              <dd className={styles.bar} aria-hidden="true">
                <span style={{ width: `${(100 * p.points) / most}%`, background: `var(--${p.engine})` }} />
              </dd>
            </div>
          ))}
        </dl>
        {decision.degraded ? <p className={styles.note}>An engine did not answer in time, so stricter limits were used.</p> : stricter && <p className={styles.note}>The score alone would have been milder. A rule asked for more.</p>}
      </div>
      {children && <div className={styles.facts}>{children}</div>}
    </section>
  );
}
