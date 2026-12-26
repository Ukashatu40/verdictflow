import { ChartColumn, ChartSpline } from 'lucide-react';
import { Link } from 'react-router';
import { useHours, useModels, useRuleHits, useRules } from '../../api/queries';
import { Gauge } from '../../ui/charts/Gauge';
import { Lines } from '../../ui/charts/Lines';
import { channelSeries, VERDICT_SERIES } from '../../ui/charts/series';
import { VerdictColumns, type Column } from '../../ui/charts/VerdictColumns';
import { Choice } from '../../ui/Choice';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { Panel } from '../../ui/Panel';
import { ScrollArea } from '../../ui/ScrollArea';
import { useRemembered } from '../../ui/useRemembered';
import { useNow } from '../../ui/useNow';
import { number } from '../../words/money';
import { channelWords, VERDICT_WORDS, VERDICTS } from '../../words/verdicts';
import { useFeed } from '../payments/useFeed';
import { asPoints, byChannel, byHour, byScore, sum, typesByHour } from '../stats';
import { useTitle } from '../useTitle';
import styles from './AnalyticsScreen.module.css';

const LOOKS = [
  { id: 'bars' as const, name: 'Bars', icon: <ChartColumn size={14} aria-hidden="true" /> },
  { id: 'trend' as const, name: 'Trend', icon: <ChartSpline size={14} aria-hidden="true" /> },
];
type Look = (typeof LOOKS)[number]['id'];

export function AnalyticsScreen() {
  const [look, setLook] = useRemembered<Look>('analytics', ['bars', 'trend'], 'bars');
  useTitle('Analytics');
  const now = useNow();
  const hours = useHours();
  return (
    <>
      <PageHead title="Analytics" action={<Choice legend="Kind of charts" options={LOOKS} value={look} onChange={setLook} />}>
        <p>How the engine did in the last 24 hours, and how well the models did in training. The demo keeps one day, so there is no longer history to show.</p>
      </PageHead>
      <div className={styles.grid}>
        <Panel title="Decisions by hour" note="In your time zone">
          {hours.isError ? <Failure error={hours.error} onRetry={() => void hours.refetch()} /> : hours.data ? <Verdicts look={look} columns={byHour(hours.data, now)} axis="Hour" /> : <Loading what="the hours" />}
        </Panel>
        <Models />
        <Scores look={look} />
        <Channels look={look} now={now} />
        <RuleQuality />
      </div>
    </>
  );
}

function Verdicts({ look, columns, axis }: { look: Look; columns: readonly Column[]; axis: string }) {
  return look === 'trend' ? <Lines series={VERDICT_SERIES} points={asPoints(columns)} axis={axis} /> : <VerdictColumns columns={columns} axis={axis} />;
}

function Models() {
  const models = useModels();
  return (
    <Panel title="Models" note="Measured on simulated payments that the models had not seen">
      {models.isError && <Failure error={models.error} onRetry={() => void models.refetch()} />}
      {models.isPending && <Loading what="the models" />}
      {models.data?.map((m) => (
        <dl key={m.id} className={styles.model}>
          <div>
            <dt>Fraud found, at 1 false alarm in 100 honest payments</dt>
            <dd>
              <Gauge share={m.recall} colour="var(--models)" />
            </dd>
          </div>
          <div>
            <dt>Chance that a fraud scores higher than an honest payment (ROC AUC)</dt>
            <dd>
              <Gauge share={m.auc} colour="var(--models)" />
            </dd>
          </div>
          <div className={styles.version}>
            <dt>Version</dt>
            <dd>
              <span className="mono">
                {m.id} {m.version}
              </span>
            </dd>
          </div>
        </dl>
      ))}
    </Panel>
  );
}

function Scores({ look }: { look: Look }) {
  const { recent } = useFeed(false);
  return (
    <Panel title="Where the scores fall" note={recent.data && `The latest ${recent.data.length} payments. Most are plainly honest or plainly fraud, and few lie between`}>
      {recent.isError ? <Failure error={recent.error} onRetry={() => void recent.refetch()} /> : recent.data ? <Verdicts look={look} columns={byScore(recent.data)} axis="Score" /> : <Loading what="the scores" />}
    </Panel>
  );
}

function Channels({ look, now }: { look: Look; now: number }) {
  const hours = useHours();
  const rows = byChannel(hours.data ?? []);
  return (
    <Panel title="By type of payment" note={look === 'trend' ? 'Payments in each hour' : undefined}>
      {hours.isPending && <Loading what="the types" />}
      {hours.data && rows.length === 0 && <Message title="No payments in the last 24 hours" />}
      {look === 'trend' && rows.length > 0 && <Lines series={rows.map((r) => channelSeries(r.channel))} points={typesByHour(hours.data ?? [], now)} axis="Hour" />}
      {look === 'bars' && <ul className={styles.channels}>
        {rows.map(({ channel, counts }) => (
          <li key={channel}>
            <Link to={`/live?channel=${channel}`}>{channelWords(channel)}</Link>
            <strong>{number(sum(counts))}</strong>
            <span className={styles.mix} aria-hidden="true">
              {VERDICTS.map((v) => counts[v] > 0 && <span key={v} style={{ flexGrow: counts[v], background: `var(--${v})` }} />)}
            </span>
            <span className={styles.counts}>
              {VERDICTS.filter((v) => counts[v] > 0)
                .map((v) => `${number(counts[v])} ${VERDICT_WORDS[v].done.toLowerCase()}`)
                .join(', ')}
            </span>
          </li>
        ))}
      </ul>}
    </Panel>
  );
}

function RuleQuality() {
  const hits = useRuleHits();
  const names = new Map(useRules().data?.map((r) => [r.id, r.name]));
  const rows = (hits.data ?? []).toSorted((a, b) => b.hits - a.hits);
  return (
    <Panel title="Rules in practice" note="Fraud or false alarm is only known for payments that an analyst has decided" flush className={styles.wide}>
      {hits.isError && <Failure error={hits.error} onRetry={() => void hits.refetch()} />}
      {hits.isPending && <Loading what="the rules" />}
      {hits.data && rows.length === 0 && <Message title="No rule has found anything in the last 24 hours" />}
      {rows.length > 0 && (
        <ScrollArea name="Rules and what they found">
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Found</th>
                <th scope="col">Fraud</th>
                <th scope="col">False alarm</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <tr key={h.ruleId}>
                  <th scope="row">
                    <Link to={`/rules/${h.ruleId}`}>{names.get(h.ruleId) ?? h.ruleId}</Link>
                  </th>
                  <td>{h.hits}</td>
                  <td data-none={h.confirmedFraud === 0 || undefined}>{h.confirmedFraud}</td>
                  <td data-none={h.falseAlarms === 0 || undefined}>{h.falseAlarms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollArea>
      )}
    </Panel>
  );
}
