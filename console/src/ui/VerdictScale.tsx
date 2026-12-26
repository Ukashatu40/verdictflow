import type { Decision } from '../api/types';
import { VERDICT_WORDS, verdictOf } from '../words/verdicts';
import { VERDICT_ICONS } from './Badge';
import { FULL, parts, zoneOf, zones, type Engine } from './scale';
import styles from './VerdictScale.module.css';

export const ENGINE_WORDS: Record<Engine, string> = { rules: 'Written rules', models: 'Machine learning', graph: 'Fraud graph' };
const percent = (score: number) => `${(100 * score) / FULL}%`;

/**
 * The centre of the product: every payment lands somewhere between 0 and 1000, and the limits of its profile say what happens
 * there. The three engines are laid end to end, so one sees who brought the payment to where it stands.
 */
export function VerdictScale({ decision, compact }: { decision: Decision; compact?: boolean }) {
  const score = decision.riskScore ?? 0;
  const verdict = verdictOf(decision.action);
  const Icon = VERDICT_ICONS[verdict];
  const all = zones(decision.thresholdProfileId);
  const engines = parts(decision);
  const stricter = all !== null && zoneOf(score, all) !== verdict;

  return (
    <section className={styles.scale} data-verdict={verdict} data-compact={compact || undefined} aria-label="Decision">
      <div className={styles.head}>
        <span className={styles.seal} aria-hidden="true">
          <Icon size={compact ? 22 : 28} strokeWidth={2.2} />
        </span>
        <div>
          <h2 className={styles.done}>{VERDICT_WORDS[verdict].done}</h2>
          <p className={styles.meaning}>{VERDICT_WORDS[verdict].meaning}</p>
        </div>
        <p className={styles.score}>
          <strong>{score}</strong> of {FULL} risk points
        </p>
      </div>

      <div className={styles.chart} aria-hidden="true">
        {all && (
          <div className={styles.zones}>
            {all.map((z) => (
              <div key={z.verdict} style={{ width: percent(z.to - z.from), '--zone': `var(--${z.verdict})` } as React.CSSProperties} data-here={z.verdict === verdict || undefined}>
                <span>{VERDICT_WORDS[z.verdict].sign}</span>
              </div>
            ))}
          </div>
        )}
        <div className={styles.track}>
          {engines.map((p) => p.points > 0 && <div key={p.engine} style={{ width: percent(p.points), background: `var(--${p.engine})` }} />)}
          <div className={styles.needle} style={{ left: percent(score) }} />
        </div>
        <div className={styles.ticks}>
          {[0, ...(all?.slice(1).map((z) => z.from) ?? []), FULL].map((t) => (
            <span key={t} style={{ left: percent(t) }}>
              {t}
            </span>
          ))}
        </div>
      </div>

      <dl className={styles.engines}>
        {engines.map((p) => (
          <div key={p.engine}>
            <dt>
              <i style={{ background: `var(--${p.engine})` }} aria-hidden="true" />
              {ENGINE_WORDS[p.engine]}
            </dt>
            <dd>{p.answered ? `${p.points} ${p.points === 1 ? 'point' : 'points'}` : 'did not answer'}</dd>
          </div>
        ))}
      </dl>
      {decision.degraded ? <p className={styles.note}>An engine did not answer in time, so stricter limits were used.</p> : stricter && <p className={styles.note}>The score alone would have been milder. A rule asked for more.</p>}
    </section>
  );
}
