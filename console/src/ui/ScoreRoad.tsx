import type { Decision } from '../api/types';
import { VERDICT_WORDS, verdictOf } from '../words/verdicts';
import { FULL, parts, zoneOf, zones, type Engine } from './road';
import styles from './ScoreRoad.module.css';
import { VerdictSign } from './VerdictSign';

const ENGINE_WORDS: Record<Engine, string> = { rules: 'Rules', models: 'Models', graph: 'Fraud graph' };
const percent = (score: number) => `${(100 * score) / FULL}%`;

/** The score as a road: the limits stand along it, and the points of the three engines lead up to the payment. */
export function ScoreRoad({ decision }: { decision: Decision }) {
  const score = decision.riskScore ?? 0;
  const verdict = verdictOf(decision.action);
  const stretches = zones(decision.thresholdProfileId);
  const engines = parts(decision);
  const stricter = stretches !== null && zoneOf(score, stretches) !== verdict;

  return (
    <section className={styles.panel} data-theme="dark" aria-label="Decision">
      <div className={styles.verdict}>
        <VerdictSign verdict={verdict} size={64} />
        <div>
          <h2 className={styles.done}>{VERDICT_WORDS[verdict].done}</h2>
          <p>{VERDICT_WORDS[verdict].meaning}</p>
        </div>
        <p className={styles.score}>
          <span className={styles.points}>{score}</span> of {FULL} risk points
        </p>
      </div>

      <div className={styles.map} aria-hidden="true">
        {stretches && (
          <div className={styles.signs}>
            {stretches.map((z) => (
              <div key={z.verdict} className={styles.sign} style={{ width: percent(z.to - z.from) }} data-current={z.verdict === verdict || undefined}>
                <VerdictSign verdict={z.verdict} size={16} />
                <span>{VERDICT_WORDS[z.verdict].sign}</span>
              </div>
            ))}
          </div>
        )}
        <div className={styles.road}>
          <div className={styles.lane}>
            {engines.map((p) => p.points > 0 && <div key={p.engine} className={styles.part} style={{ width: percent(p.points), background: `var(--${p.engine})` }} />)}
          </div>
          {stretches?.slice(1).map((z) => <div key={z.verdict} className={styles.limit} style={{ left: percent(z.from) }} />)}
          <div className={styles.payment} style={{ left: percent(score) }} />
        </div>
        <div className={styles.ticks}>
          {[0, ...(stretches?.slice(1).map((z) => z.from) ?? []), FULL].map((t) => (
            <span key={t} style={{ left: percent(t) }}>
              {t}
            </span>
          ))}
        </div>
      </div>

      <dl className={styles.legend}>
        {engines.map((p) => (
          <div key={p.engine}>
            <dt>
              <span className={styles.swatch} style={{ background: `var(--${p.engine})` }} aria-hidden="true" />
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
