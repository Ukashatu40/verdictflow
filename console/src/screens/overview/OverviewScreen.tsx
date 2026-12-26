import { ArrowRight, Play } from 'lucide-react';
import { Link } from 'react-router';
import { useAccess } from '../../api/ApiProvider';
import { useCases, useHours, useRuleHits, useRules } from '../../api/queries';
import type { CaseFile } from '../../api/types';
import { VERDICT_ICONS } from '../../ui/Badge';
import { ButtonLink } from '../../ui/Button';
import { BarList } from '../../ui/charts/BarList';
import { VerdictColumns } from '../../ui/charts/VerdictColumns';
import { Countdown } from '../../ui/Countdown';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { Panel } from '../../ui/Panel';
import { useNow } from '../../ui/useNow';
import { fromKobo, number } from '../../words/money';
import { VERDICT_WORDS, VERDICTS } from '../../words/verdicts';
import { PaymentTable } from '../payments/PaymentTable';
import { useFeed } from '../payments/useFeed';
import { byHour, byScore, sum, totals } from '../stats';
import { useTitle } from '../useTitle';
import styles from './OverviewScreen.module.css';

const LATEST = 9;
const TOP = 8;

export function OverviewScreen() {
  const { api } = useAccess();
  const live = api.kind === 'live';
  const { recent, connected } = useFeed(false);
  const now = useNow(5_000);
  useTitle('');

  return (
    <div className={styles.overview}>
      <PageHead
        title="Overview"
        action={
          <ButtonLink to="/stories">
            <Play size={15} fill="currentColor" aria-hidden="true" />
            Play a payment story
          </ButtonLink>
        }
      >
        <p>Every payment is scored by written rules, machine learning and a fraud graph. This is what they decided in the last 24 hours.</p>
      </PageHead>

      <Decided now={now} />

      <Panel
        className={styles.stream}
        title={live ? 'Arriving now' : 'Recorded payments'}
        note={live ? (connected ? 'One invented payment every few seconds, while you watch' : 'Connecting to the stream…') : 'New ones arrive when the server is awake'}
        flush
        action={<More to="/live">All payments</More>}
      >
        {recent.isError && <Failure error={recent.error} onRetry={() => void recent.refetch()} />}
        {recent.isPending && <Loading what="the payments" />}
        {recent.data?.length === 0 && <Message title="No payments yet">The first one arrives in a few seconds.</Message>}
        {recent.data && recent.data.length > 0 && <PaymentTable payments={recent.data.slice(0, LATEST)} now={live ? now : undefined} short />}
      </Panel>
      <div className={styles.beside}>
        <Waiting now={now} />
        <TopRules />
      </div>

      <Panel className={styles.scores} title="Where the scores fall" note={`The latest ${recent.data?.length ?? 0} payments on the scale from 0 to 1000`}>
        {recent.data ? <VerdictColumns columns={byScore(recent.data)} axis="Risk points" /> : <Loading what="the scores" />}
      </Panel>
      <Hours now={now} />
    </div>
  );
}

function More({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className={styles.more}>
      {children}
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}

/** How the day was decided: one bar for all payments, and each part of it leads to its payments. */
function Decided({ now }: { now: number }) {
  const hours = useHours();
  const cases = useCases();
  if (hours.isError) return <Failure error={hours.error} onRetry={() => void hours.refetch()} />;
  const counts = totals(hours.data ?? []);
  const all = sum(counts);
  const waiting = (cases.data ?? []).filter((c) => c.status !== 'resolved');
  const late = waiting.filter((c) => Date.parse(c.dueAt) < now).length;

  return (
    <section className={styles.decided} aria-label="Decided in the last 24 hours" aria-busy={hours.isPending}>
      <div className={styles.all}>
        <p>Payments decided</p>
        <p className={styles.figure}>{hours.data ? number(all) : '–'}</p>
      </div>
      <div className={styles.mix}>
        <div className={styles.bar} aria-hidden="true">
          {VERDICTS.map((v) => counts[v] > 0 && <div key={v} style={{ flexGrow: counts[v], background: `var(--${v})` }} />)}
        </div>
        <ul>
          {VERDICTS.map((v) => {
            const Icon = VERDICT_ICONS[v];
            return (
              <li key={v}>
                <Link to={`/live?verdict=${v}`}>
                  <Icon size={15} strokeWidth={2.4} color={`var(--${v}-ink)`} aria-hidden="true" />
                  <span>{VERDICT_WORDS[v].done}</span>
                  <strong>{hours.data ? number(counts[v]) : '–'}</strong>
                  <span className={styles.share}>{all > 0 && `${Math.round((100 * counts[v]) / all)}%`}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <div className={styles.open}>
        <p>Open cases</p>
        <p className={styles.figure}>{cases.data ? number(waiting.length) : '–'}</p>
        <p className={styles.late} data-late={late > 0 || undefined}>
          {cases.data && (late > 0 ? `${late} past the time limit` : 'None past the time limit')}
        </p>
      </div>
    </section>
  );
}

function Waiting({ now }: { now: number }) {
  const cases = useCases();
  const open = (cases.data ?? []).filter((c) => c.status !== 'resolved').toSorted((a, b) => a.dueAt.localeCompare(b.dueAt));
  return (
    <Panel title="Needs a person" note="The most urgent first" action={<More to="/cases">Queue</More>} flush>
      {cases.isError && <Failure error={cases.error} onRetry={() => void cases.refetch()} />}
      {cases.isPending && <Loading what="the queue" />}
      {cases.data && open.length === 0 && (
        <Message title="Nothing is waiting">
          <p>A payment lands here when the engines are not sure enough to decide alone.</p>
        </Message>
      )}
      <ul className={styles.waiting}>
        {open.slice(0, 4).map((c: CaseFile) => (
          <li key={c.id}>
            <Link to={`/cases/${c.id}`}>
              <span className={styles.what}>
                <strong>{fromKobo(c.amountMinor)}</strong>
                <span>{c.merchant}</span>
              </span>
              <span className={styles.risk}>{c.score}</span>
              <Countdown dueAt={c.dueAt} now={now} />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Hours({ now }: { now: number }) {
  const hours = useHours();
  return (
    <Panel className={styles.hours} title="Payments by hour" note="The last 24 hours, in your time zone">
      {hours.data ? <VerdictColumns columns={byHour(hours.data, now)} axis="Hour" /> : hours.isError ? <Failure error={hours.error} /> : <Loading what="the hours" />}
    </Panel>
  );
}

function TopRules() {
  const hits = useRuleHits();
  const rules = useRules();
  const names = new Map(rules.data?.map((r) => [r.id, r.name]));
  const top = (hits.data ?? []).toSorted((a, b) => b.hits - a.hits).slice(0, TOP);
  return (
    <Panel title="Rules that found most" note="Payments per rule in 24 hours" action={<More to="/rules">All rules</More>}>
      {hits.isError && <Failure error={hits.error} />}
      {hits.isPending && <Loading what="the rules" />}
      {hits.data && top.length === 0 && <Message title="No rule has found anything yet" />}
      <BarList bars={top.map((h) => ({ id: h.ruleId, code: h.ruleId, name: names.get(h.ruleId) ?? 'Unknown rule', value: h.hits, to: `/rules/${h.ruleId}` }))} />
    </Panel>
  );
}
