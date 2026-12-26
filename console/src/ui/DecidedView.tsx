import type { Decided } from '../api/queries';
import type { Decision, Warning } from '../api/types';
import { factWords, patternWords, ruleFacts, type Fact } from '../words/facts';
import { LANGUAGES, useLanguage } from '../words/language';
import { fromKobo } from '../words/money';
import { channelWords } from '../words/verdicts';
import { Choice } from './Choice';
import styles from './DecidedView.module.css';
import { ScoreRoad } from './ScoreRoad';

/** One decided payment: what was paid, the decision, why, and what the customer is told. */
export function DecidedView({ decided }: { decided: Decided }) {
  const { payment, decision, warning, source } = decided;
  return (
    <div className={styles.decided}>
      <p className={styles.payment}>
        <strong>{fromKobo(payment.amountMinor)}</strong>
        <span>
          {channelWords(payment.channel)}, {payment.merchantName}, {payment.city}
        </span>
        <time dateTime={payment.decidedAt}>
          {source === 'recorded' ? 'Recorded ' : 'Decided '}
          {new Date(payment.decidedAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}
        </time>
      </p>
      <ScoreRoad decision={decision} />
      <div className={styles.reasons}>
        <Rules decision={decision} />
        <Models decision={decision} />
      </div>
      <Graph decision={decision} />
      {warning && <ToTheCustomer warning={warning} />}
      <Details decision={decision} />
    </div>
  );
}

function Facts({ facts }: { facts: readonly Fact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Rules({ decision }: { decision: Decision }) {
  const rules = (decision.triggeredRules ?? []).filter((r) => r.triggered);
  return (
    <section>
      <h3>What the rules found</h3>
      {rules.length === 0 && <p className={styles.none}>No rule applies.</p>}
      <ul className={styles.rules}>
        {rules.map((r) => (
          <li key={r.ruleId}>
            <p className={styles.rule}>{r.ruleName}</p>
            <Facts facts={ruleFacts(r.matchedValues)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Models({ decision }: { decision: Decision }) {
  const features = (decision.topFeatures ?? []).filter((f) => f.featureName && Math.abs(f.contribution ?? 0) >= 0.05);
  const most = Math.max(...features.map((f) => Math.abs(f.contribution ?? 0)));
  return (
    <section>
      <h3>What moved the models most</h3>
      {features.length === 0 && <p className={styles.none}>Nothing stood out.</p>}
      <ul className={styles.features}>
        {features.map((f) => {
          const { label, value } = factWords(f.featureName ?? '', f.featureValue ?? '');
          const contribution = f.contribution ?? 0;
          return (
            <li key={f.featureName}>
              <span>
                {label}: <strong className={styles.value}>{value}</strong>
              </span>
              <span className={styles.effect}>{contribution > 0 ? 'more risk' : 'less risk'}</span>
              <span className={styles.bar} data-less={contribution < 0 || undefined} style={{ width: `${(100 * Math.abs(contribution)) / most}%` }} aria-hidden="true" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Graph({ decision }: { decision: Decision }) {
  const patterns = decision.topologyMatches ?? [];
  return (
    <section>
      <h3>What the fraud graph saw</h3>
      {patterns.length === 0 && <p className={styles.none}>No known fraud pattern around this payment.</p>}
      <ul>
        {patterns.map((p) => (
          <li key={p.templateId}>
            <p className={styles.rule}>{p.templateName}</p>
            <p>{patternWords(p.templateId ?? '')}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ToTheCustomer({ warning }: { warning: Warning }) {
  const { language, choose } = useLanguage();
  const text = warning.texts[language];
  return (
    <section className={styles.told}>
      <div className={styles.toldHead}>
        <h3>What the customer is told</h3>
        <Choice legend="Language of the message" options={LANGUAGES} value={language} onChange={choose} />
      </div>
      <div className={styles.message} lang={language}>
        <p className={styles.rule}>{text.title}</p>
        <p>{text.text}</p>
      </div>
      <p className={styles.none}>Shown through: {warning.to}.</p>
    </section>
  );
}

function Details({ decision }: { decision: Decision }) {
  const micros = decision.decisionLatencyMicros;
  const rows: Fact[] = [
    { label: 'Payment', value: decision.transactionId ?? 'unknown' },
    { label: 'Time to decide', value: micros ? `${(micros / 1000).toFixed(1)} ms` : 'not measured' },
    { label: 'Score limits', value: decision.thresholdProfileId ?? 'unknown' },
    { label: 'Rules', value: decision.ruleSetVersion ?? 'unknown' },
    { label: 'Models', value: decision.modelVersion ?? 'unknown' },
  ];
  return (
    <details className={styles.details}>
      <summary>Technical details</summary>
      <Facts facts={rows} />
      <p>{decision.explanationText}</p>
    </details>
  );
}
