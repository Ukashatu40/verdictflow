import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useRule, useRuleHits, useRules } from '../../api/queries';
import type { Channel, RuleHits, RuleInfo } from '../../api/types';
import { Level } from '../../ui/Badge';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { actionWords, categoryWords, conditionWords, scopeWords, type ConditionWords } from '../../words/rules';
import { CHANNEL_WORDS } from '../../words/verdicts';
import { useTitle } from '../useTitle';
import styles from './RulesScreen.module.css';

/** Channels that rules name but no story uses. */
const OTHER_CHANNELS: Record<string, string> = { MOBILE_WALLET: 'Mobile wallet', UPI: 'UPI transfer' };
const channelName = (c: string) => CHANNEL_WORDS[`CHANNEL_${c}` as Channel] ?? OTHER_CHANNELS[c] ?? c;
const NO_HITS: Omit<RuleHits, 'ruleId'> = { hits: 0, confirmedFraud: 0, falseAlarms: 0 };

export function RulesScreen() {
  const { ruleId } = useParams();
  const rules = useRules();
  const hits = new Map(useRuleHits().data?.map((h) => [h.ruleId, h]));
  const [category, setCategory] = useState('');
  const chosen = rules.data?.find((r) => r.id === ruleId);
  useTitle(chosen ? chosen.name : 'Rules');
  const categories = [...new Set(rules.data?.map((r) => r.category))];

  return (
    <div className={styles.screen} data-chosen={ruleId ? '' : undefined}>
      <PageHead title="Rules">
        <p>The written half of the engine. People wrote these {rules.data?.length} rules, so every one can be read, argued with and measured. Nobody can change them in this demo.</p>
      </PageHead>
      {rules.isError && <Failure error={rules.error} onRetry={() => void rules.refetch()} />}
      {rules.isPending && <Loading what="the rules" />}
      {rules.data && (
        <div className={styles.columns}>
          <section className={styles.catalogue} aria-label="All rules">
            <div className={styles.filter}>
              <select aria-label="Kind of rule" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">All kinds</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {categoryWords(c)}
                  </option>
                ))}
              </select>
              <p>Found counts the last 24 hours</p>
            </div>
            <table>
              <thead>
                <tr>
                  <th scope="col">Rule</th>
                  <th scope="col" className={styles.kind}>
                    Kind
                  </th>
                  <th scope="col" className={styles.severity}>
                    Severity
                  </th>
                  <th scope="col" className={styles.number}>
                    Found
                  </th>
                </tr>
              </thead>
              <tbody>
                {rules.data
                  .filter((r) => !category || r.category === category)
                  .map((r) => (
                    <tr key={r.id} data-chosen={r.id === ruleId || undefined}>
                      <th scope="row">
                        <span className="mono">{r.id}</span>
                        <Link to={`/rules/${r.id}`} aria-current={r.id === ruleId || undefined}>
                          {r.name}
                        </Link>
                      </th>
                      <td className={styles.kind}>{categoryWords(r.category)}</td>
                      <td className={styles.severity}>
                        <Level level={r.severity} />
                      </td>
                      <td className={styles.number} data-none={!hits.get(r.id)?.hits || undefined}>
                        {hits.get(r.id)?.hits ?? 0}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
          <div className={styles.detail}>
            {chosen ? (
              <Definition key={chosen.id} rule={chosen} hits={hits.get(chosen.id) ?? NO_HITS} />
            ) : ruleId ? (
              <Message title="There is no such rule">
                <Link to="/rules">See all rules</Link>
              </Message>
            ) : (
              <div className={styles.choose}>
                <Message title="Choose a rule">
                  <p>What it looks for and what it does appear here.</p>
                </Message>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Definition({ rule, hits }: { rule: RuleInfo; hits: Omit<RuleHits, 'ruleId'> }) {
  const definition = useRule(rule.id);
  const judged = hits.confirmedFraud + hits.falseAlarms;
  return (
    <article className={styles.definition}>
      <Link to="/rules" className={styles.back}>
        All rules
      </Link>
      <p className={styles.reference}>
        <span className="mono">{rule.id}</span> version {rule.version}
      </p>
      <h2>{rule.name}</h2>
      {definition.isError && <Failure error={definition.error} onRetry={() => void definition.refetch()} />}
      {definition.isPending && <Loading what="the rule" />}
      {definition.data && (
        <>
          <p className={styles.description}>{definition.data.description}</p>
          <h3>When</h3>
          <Condition words={conditionWords(definition.data.when)} />
          <h3>Then</h3>
          <ul className={styles.then}>
            {definition.data.actions.map((a) => (
              <li key={a.type}>{actionWords(a)}</li>
            ))}
          </ul>
          <dl className={styles.facts}>
            <div>
              <dt>Counted for each</dt>
              <dd>{scopeWords(definition.data.entity_scope)}</dd>
            </div>
            <div>
              <dt>Used for</dt>
              <dd>{definition.data.applies_to?.channels?.map(channelName).join(', ') ?? 'All payments'}</dd>
            </div>
            <div>
              <dt>Found in 24 hours</dt>
              <dd>{hits.hits === 1 ? '1 payment' : `${hits.hits} payments`}</dd>
            </div>
            <div>
              <dt>Judged by analysts</dt>
              <dd>{judged === 0 ? 'none yet' : `${hits.confirmedFraud} fraud, ${hits.falseAlarms} false alarm`}</dd>
            </div>
          </dl>
        </>
      )}
    </article>
  );
}

function Condition({ words }: { words: ConditionWords }) {
  if ('what' in words) {
    return (
      <p className={styles.test}>
        {words.what} {words.how && <span>{words.how} </span>}<strong>{words.limit}</strong>
      </p>
    );
  }
  const [parts, name] = 'all' in words ? [words.all, 'All of these'] : [words.any, 'At least one of these'];
  return (
    <div className={styles.group}>
      <p>{name}</p>
      <ul>
        {parts.map((p, i) => (
          <li key={i}>
            <Condition words={p} />
          </li>
        ))}
      </ul>
    </div>
  );
}
