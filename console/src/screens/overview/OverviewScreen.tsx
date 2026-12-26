import { ArrowRight, ChartNoAxesCombined, ChartSpline, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAccess } from '../../api/ApiProvider';
import { useCases, useHours, useRuleHits, useRules } from '../../api/queries';
import type { CaseFile, Payment } from '../../api/types';
import { ButtonLink } from '../../ui/Button';
import { AreaLine } from '../../ui/charts/AreaLine';
import { BarList } from '../../ui/charts/BarList';
import { Donut } from '../../ui/charts/Donut';
import { BEATS, Pulse } from '../../ui/charts/Pulse';
import { Spark } from '../../ui/charts/Spark';
import { POINTS, Trend, WINDOW } from '../../ui/charts/Trend';
import { TownMap } from '../../ui/charts/TownMap';
import { Choice } from '../../ui/Choice';
import { Countdown } from '../../ui/Countdown';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { Panel } from '../../ui/Panel';
import { useRemembered } from '../../ui/useRemembered';
import { useNow } from '../../ui/useNow';
import { fromKobo, number, shortFromKobo } from '../../words/money';
import { PaymentTable } from '../payments/PaymentTable';
import { useFeed } from '../payments/useFeed';
import { averageRisk, byHour, byTown, declinedValue, inGroups, shares, sum, totals, wholeValue } from '../stats';
import { useTitle } from '../useTitle';
import styles from './OverviewScreen.module.css';

const LATEST = 9;
const TOP = 6;
const GROUPS = 16;

const LOOKS = [
  { id: 'payments' as const, name: 'Payments', icon: <ChartNoAxesCombined size={14} aria-hidden="true" /> },
  { id: 'trend' as const, name: 'Trend', icon: <ChartSpline size={14} aria-hidden="true" /> },
];

export function OverviewScreen() {
  const { api } = useAccess();
  const live = api.kind === 'live';
  const { recent, connected } = useFeed(false);
  const now = useNow(5_000);
  const [look, setLook] = useRemembered('pulse', ['payments', 'trend'], 'payments');
  useTitle('');
  const payments = recent.data ?? [];
  const nothing = recent.isError ? <Failure error={recent.error} onRetry={() => void recent.refetch()} /> : recent.isPending ? <Loading what="the payments" /> : payments.length === 0 ? <Message title="No payments yet">The first one arrives in a few seconds.</Message> : null;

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
        <p>Every payment is scored by written rules, machine learning and a fraud graph.</p>
      </PageHead>

      <Figures payments={payments} now={now} />

      <Panel
        className={styles.pulse}
        title="Risk pulse"
        note={live ? `The latest ${Math.min(payments.length, BEATS)} payments as they are decided` : 'Recorded payments. New ones arrive when the server is awake'}
        action={
          <div className={styles.look}>
            {live && <Beat connected={connected} />}
            <Choice legend="Kind of chart" options={LOOKS} value={look} onChange={setLook} />
          </div>
        }
      >
        {nothing ?? (look === 'trend' ? <Trend points={shares(payments, WINDOW, POINTS)} live={live} /> : <Pulse payments={payments} live={live} />)}
      </Panel>
      <Decisions />

      <Panel className={styles.stream} title={live ? 'Arriving now' : 'Recorded payments'} note={live ? (connected ? 'One invented payment every few seconds, while you watch' : 'Connecting to the stream…') : 'New ones arrive when the server is awake'} flush action={<More to="/live">All payments</More>}>
        {nothing ?? <PaymentTable payments={payments.slice(0, LATEST)} now={live ? now : undefined} short />}
      </Panel>
      <Panel className={styles.towns} title="Where the money moves" note={`Towns in the latest ${payments.length} payments`}>
        {nothing ?? <TownMap towns={byTown(payments)} listed={6} />}
      </Panel>

      <Waiting now={now} />
      <TopRules />
      <Hours now={now} />
    </div>
  );
}

function Beat({ connected }: { connected: boolean }) {
  return (
    <p className={styles.beat} data-on={connected || undefined}>
      <i aria-hidden="true" />
      {connected ? 'Receiving' : 'Connecting'}
    </p>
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

/** One instrument with five readings. Three count the whole day, one the latest payments, and each says which. */
function Figures({ payments, now }: { payments: readonly Payment[]; now: number }) {
  const hours = useHours();
  const cases = useCases();
  const day = totals(hours.data ?? []);
  const all = sum(day);
  const columns = byHour(hours.data ?? [], now);
  const waiting = (cases.data ?? []).filter((c) => c.status !== 'resolved');
  const late = waiting.filter((c) => Date.parse(c.dueAt) < now).length;
  const known = payments.length > 0;
  return (
    <section className={styles.figures} aria-label="Key figures" aria-busy={hours.isPending || cases.isPending}>
      <Figure name="Payments decided" value={hours.data ? number(all) : '–'} note="in 24 hours" spark={<Spark values={columns.map((c) => sum(c.counts))} colour="var(--mark)" />} />
      <Figure name="Declined" value={hours.data ? number(day.decline) : '–'} note={all > 0 ? `${((100 * day.decline) / all).toFixed(1)}% in 24 hours` : 'in 24 hours'} spark={<Spark values={columns.map((c) => c.counts.decline)} colour="var(--decline)" />} />
      <Figure name="Value declined" value={hours.data ? shortFromKobo(declinedValue(hours.data)) : '–'} note={hours.data ? `of ${shortFromKobo(wholeValue(hours.data))} in 24 hours` : ''} spark={<Spark values={columns.map((c) => declinedValue((hours.data ?? []).filter((h) => Date.parse(h.hour) === Number(c.id))))} colour="var(--decline)" />} />
      <Figure name="Average risk" value={known ? averageRisk(payments).toFixed(0) : '–'} note={`points in the latest ${payments.length}`} spark={<Spark values={inGroups(payments, GROUPS, averageRisk)} colour="var(--mark)" />} />
      <Figure name="Open cases" value={cases.data ? number(waiting.length) : '–'} note={cases.data ? late > 0 ? <strong className={styles.late}>{late} past the time limit</strong> : 'none past the time limit' : ''} spark={<More to="/cases">Queue</More>} />
    </section>
  );
}

function Figure({ name, value, note, spark }: { name: string; value: string; note: ReactNode; spark: ReactNode }) {
  return (
    <div className={styles.figure}>
      <p className={styles.name}>{name}</p>
      <p className={styles.value}>{value}</p>
      <p className={styles.note}>{note}</p>
      <div className={styles.spark}>{spark}</div>
    </div>
  );
}

function Decisions() {
  const hours = useHours();
  return (
    <Panel className={styles.decisions} title="Decisions" note="In the last 24 hours">
      {hours.isError ? <Failure error={hours.error} onRetry={() => void hours.refetch()} /> : hours.data ? <Donut counts={totals(hours.data)} unit="payments" to={(v) => `/live?verdict=${v}`} /> : <Loading what="the decisions" />}
    </Panel>
  );
}

function Waiting({ now }: { now: number }) {
  const cases = useCases();
  const open = (cases.data ?? []).filter((c) => c.status !== 'resolved').toSorted((a, b) => a.dueAt.localeCompare(b.dueAt));
  return (
    <Panel open className={styles.third} title="Needs a person" note="The most urgent first" action={<More to="/cases">Queue</More>} flush>
      {cases.isError && <Failure error={cases.error} onRetry={() => void cases.refetch()} />}
      {cases.isPending && <Loading what="the queue" />}
      {cases.data && open.length === 0 && (
        <Message title="Nothing is waiting">
          <p>A payment lands here when the engines are not sure enough to decide alone.</p>
        </Message>
      )}
      <ul className={styles.waiting}>
        {open.slice(0, 5).map((c: CaseFile) => (
          <li key={c.id}>
            <Link to={`/cases/${c.id}`}>
              <span className={styles.risk}>{c.score}</span>
              <span className={styles.what}>
                <strong>{fromKobo(c.amountMinor)}</strong>
                <span>{c.merchant}</span>
              </span>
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
    <Panel open className={styles.third} title="Payments by hour" note="The last 24 hours, in your time zone">
      {hours.data ? <AreaLine moments={byHour(hours.data, now).map((c) => ({ id: c.id, name: c.name, tick: c.tick, value: sum(c.counts), part: c.counts.decline }))} value="Payments" part="Declined" /> : hours.isError ? <Failure error={hours.error} /> : <Loading what="the hours" />}
    </Panel>
  );
}

function TopRules() {
  const hits = useRuleHits();
  const rules = useRules();
  const byId = new Map(rules.data?.map((r) => [r.id, r]));
  const top = (hits.data ?? []).toSorted((a, b) => b.hits - a.hits).slice(0, TOP);
  return (
    <Panel open className={styles.third} title="Rules that found most" note="Payments per rule in 24 hours" action={<More to="/rules">All rules</More>}>
      {hits.isError && <Failure error={hits.error} />}
      {hits.isPending && <Loading what="the rules" />}
      {hits.data && top.length === 0 && <Message title="No rule has found anything yet" />}
      <BarList bars={top.map((h) => ({ id: h.ruleId, code: h.ruleId, name: byId.get(h.ruleId)?.name ?? 'Unknown rule', level: byId.get(h.ruleId)?.severity, value: h.hits, to: `/rules/${h.ruleId}` }))} />
    </Panel>
  );
}
