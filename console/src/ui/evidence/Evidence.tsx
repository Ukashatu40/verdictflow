import { Link } from 'react-router';
import { useNeighbourhood } from '../../api/queries';
import type { Decision, Warning } from '../../api/types';
import { factWords, patternWords, ruleFacts } from '../../words/facts';
import { LANGUAGES, useLanguage } from '../../words/language';
import { Level } from '../Badge';
import { Choice } from '../Choice';
import { NeighbourhoodMap } from '../graph/NeighbourhoodMap';
import { Failure, Loading } from '../Message';
import { Panel } from '../Panel';
import { toSeverity } from './severity';
import styles from './Evidence.module.css';

/** Written rules and machine learning stand apart: a rule can be read and argued with, a model only weighs. */
export function RulesFound({ decision }: { decision: Decision }) {
  const rules = (decision.triggeredRules ?? []).filter((r) => r.triggered);
  return (
    <Panel title="Written rules" note={rules.length === 0 ? undefined : `${rules.length} of the active rules ${rules.length === 1 ? 'applies' : 'apply'} to this payment`} flush>
      {rules.length === 0 && <p className={styles.none}>No rule applies to this payment.</p>}
      <ul className={styles.rules}>
        {rules.map((r) => (
          <li key={r.ruleId}>
            <div className={styles.ruleHead}>
              <h3>
                <Link to={`/rules/${r.ruleId}`}>{r.ruleName}</Link>
              </h3>
              <Level level={toSeverity(r.severity)} />
            </div>
            <dl className={styles.facts}>
              {ruleFacts(r.matchedValues).map((f) => (
                <div key={f.label}>
                  <dt>{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The five strongest reasons of the models, to both sides of a middle line. Below 0.05 nobody would see a bar. */
export function ModelReasons({ decision }: { decision: Decision }) {
  const features = (decision.topFeatures ?? []).filter((f) => f.featureName && Math.abs(f.contribution ?? 0) >= 0.05);
  const most = Math.max(...features.map((f) => Math.abs(f.contribution ?? 0)));
  return (
    <Panel title="Machine learning" note={features.length === 0 ? undefined : 'What moved the models most, and to which side'}>
      {features.length === 0 && <p className={styles.nothing}>Nothing stood out to the models.</p>}
      {features.length > 0 && (
        <table className={styles.features}>
          <thead>
            <tr>
              <th scope="col">What they looked at</th>
              <th scope="col">
                <span>Less risk</span>
                <span>More risk</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {features.map((f) => {
              const { label, value } = factWords(f.featureName ?? '', f.featureValue ?? '');
              const weight = f.contribution ?? 0;
              return (
                <tr key={f.featureName}>
                  <th scope="row">
                    {label}
                    <strong>{value}</strong>
                  </th>
                  <td>
                    <span className="visually-hidden">{weight > 0 ? 'more risk' : 'less risk'}</span>
                    <span className={styles.weight} data-less={weight < 0 || undefined} style={{ width: `calc(${(50 * Math.abs(weight)) / most}% - 1px)` }} aria-hidden="true" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

export function GraphFound({ decision, paymentId }: { decision: Decision; paymentId: string }) {
  const graph = useNeighbourhood(paymentId);
  const patterns = decision.topologyMatches ?? [];
  return (
    <Panel title="Fraud graph" note={patterns.length === 0 ? 'No known fraud pattern around this payment' : undefined}>
      {patterns.length > 0 && (
        <ul className={styles.patterns}>
          {patterns.map((p) => (
            <li key={p.templateId}>
              <h3>{p.templateName}</h3>
              <p>{patternWords(p.templateId ?? '')}</p>
            </li>
          ))}
        </ul>
      )}
      {graph.isError && <Failure error={graph.error} onRetry={() => void graph.refetch()} />}
      {graph.isPending && <Loading what="the graph" />}
      {graph.data && <NeighbourhoodMap graph={graph.data} />}
    </Panel>
  );
}

export function ToTheCustomer({ warning }: { warning: Warning }) {
  const { language, choose } = useLanguage();
  const text = warning.texts[language];
  return (
    <Panel title="What the customer is told" note={`Shown through: ${warning.to}`} action={<Choice legend="Language of the message" options={LANGUAGES} value={language} onChange={choose} />}>
      <div className={styles.phone} lang={language}>
        <p className={styles.phoneTitle}>{text.title}</p>
        <p>{text.text}</p>
      </div>
    </Panel>
  );
}
