import { ChevronLeft, ChevronRight, Pause, Play, Search } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAccess } from '../../api/ApiProvider';
import { VERDICT_ICONS } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Choice } from '../../ui/Choice';
import { Failure, Loading, Message } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { useNow } from '../../ui/useNow';
import { CHANNEL_WORDS, VERDICT_WORDS, VERDICTS } from '../../words/verdicts';
import { useTitle } from '../useTitle';
import styles from './PaymentsScreen.module.css';
import { PaymentTable } from './PaymentTable';
import { countByVerdict, matching, pageOf, selectionOf, type SortKey } from './select';
import { KEPT, useFeed } from './useFeed';

const CHANNELS = Object.entries(CHANNEL_WORDS);
const TIMES = [
  [0, 'Any time'],
  [15, 'Last 15 minutes'],
  [60, 'Last hour'],
  [360, 'Last 6 hours'],
] as const;

export function PaymentsScreen() {
  const { api } = useAccess();
  const live = api.kind === 'live';
  const [paused, setPaused] = useState(false);
  const { recent, connected } = useFeed(paused);
  const [search, setSearch] = useSearchParams();
  const now = useNow(5_000);
  useTitle('Payments');

  const selection = selectionOf(search);
  /** Every new choice starts on the first page again. */
  const change = (values: Record<string, string>) =>
    setSearch(
      (old) => {
        old.delete('page');
        for (const [name, value] of Object.entries(values)) {
          if (value) old.set(name, value);
          else old.delete(name);
        }
        return old;
      },
      { replace: true },
    );
  const sort = (key: SortKey) => change({ sort: key === 'time' ? '' : key, order: selection.sort === key && !selection.rising ? 'rising' : '' });

  const fitting = matching(recent.data ?? [], selection, now);
  const counts = countByVerdict(fitting);
  const { rows, all, pages, page } = pageOf(fitting, selection);

  return (
    <>
      <PageHead
        title={live ? 'Payments' : 'Recorded payments'}
        action={
          live && (
            <>
              <p role="status" className={styles.state}>
                {paused ? 'Paused' : connected ? 'New payments arrive by themselves' : 'Connecting to the stream…'}
              </p>
              <Button look="quiet" onClick={() => setPaused(!paused)}>
                {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
                {paused ? 'Continue' : 'Pause'}
              </Button>
            </>
          )
        }
      >
        <p>{live ? `While you watch, the demo decides an invented payment every few seconds. About one in four comes from a fraud story, so there is far more fraud here than in real life. The latest ${KEPT} are listed.` : 'One payment of each story. New ones arrive when the server is awake.'}</p>
      </PageHead>

      <section className={styles.panel} aria-label="Payments">
        <div className={styles.filters}>
          <label className={styles.search}>
            <Search size={15} aria-hidden="true" />
            <span className="visually-hidden">Filter by text</span>
            <input type="search" value={selection.text} onChange={(e) => change({ q: e.target.value })} placeholder="Reference, shop, city or rule" autoComplete="off" spellCheck={false} />
          </label>
          <Choice
            legend="Decision"
            value={selection.verdict}
            onChange={(v) => change({ verdict: v === 'all' ? '' : v })}
            options={[
              { id: 'all' as const, name: 'All', count: fitting.length },
              ...VERDICTS.map((v) => {
                const Icon = VERDICT_ICONS[v];
                return { id: v, name: VERDICT_WORDS[v].done, count: counts[v], icon: <Icon size={13} strokeWidth={2.5} color={`var(--${v}-ink)`} aria-hidden="true" /> };
              }),
            ]}
          />
          <select aria-label="Payment type" value={selection.channel} onChange={(e) => change({ channel: e.target.value })}>
            <option value="">All types</option>
            {CHANNELS.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select aria-label="Time" value={selection.minutes} onChange={(e) => change({ minutes: e.target.value === '0' ? '' : e.target.value })}>
            {TIMES.map(([minutes, name]) => (
              <option key={minutes} value={minutes}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {recent.isError && <Failure error={recent.error} onRetry={() => void recent.refetch()} />}
        {recent.isPending && <Loading what="the payments" />}
        {recent.data && rows.length === 0 && (
          <Message title={recent.data.length ? 'No payment fits these filters' : 'No payments yet'}>
            {recent.data.length ? (
              <Button look="quiet" onClick={() => setSearch({}, { replace: true })}>
                Show all payments
              </Button>
            ) : (
              <p>The first one arrives in a few seconds.</p>
            )}
          </Message>
        )}
        {rows.length > 0 && <PaymentTable payments={rows} now={live ? now : undefined} sorting={{ key: selection.sort, rising: selection.rising, onSort: sort }} />}
        {pages > 1 && (
          <nav className={styles.pages} aria-label="Pages">
            <p>
              Page {page} of {pages}, {all} payments
            </p>
            <Button look="quiet" disabled={page === 1} onClick={() => change({ page: page === 2 ? '' : String(page - 1) })}>
              <ChevronLeft size={15} aria-hidden="true" />
              Back
            </Button>
            <Button look="quiet" disabled={page === pages} onClick={() => change({ page: String(page + 1) })}>
              Next
              <ChevronRight size={15} aria-hidden="true" />
            </Button>
          </nav>
        )}
      </section>
    </>
  );
}
