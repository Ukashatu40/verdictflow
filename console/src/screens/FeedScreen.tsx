import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAccess } from '../api/ApiProvider';
import type { Payment } from '../api/types';
import { Button } from '../ui/Button';
import { Failure, Loading, Message } from '../ui/Message';
import { VerdictSign } from '../ui/VerdictSign';
import { fromKobo } from '../words/money';
import { CHANNEL_WORDS, channelWords, reasonWords, VERDICT_WORDS, VERDICTS, verdictOf } from '../words/verdicts';
import styles from './FeedScreen.module.css';
import { useFeed } from './useFeed';
import { useTitle } from './useTitle';

const TIME = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const CHANNELS = Object.entries(CHANNEL_WORDS).filter(([id]) => id !== 'CHANNEL_POS' && id !== 'CHANNEL_ATM'); // no story uses these two

export function FeedScreen() {
  const { api } = useAccess();
  const [paused, setPaused] = useState(false);
  const { recent, connected } = useFeed(paused);
  const [search, setSearch] = useSearchParams();
  const verdict = search.get('verdict') ?? '';
  const channel = search.get('channel') ?? '';
  useTitle('Live payments');

  const filter = (name: string, value: string) =>
    setSearch(
      (old) => {
        if (value) old.set(name, value);
        else old.delete(name);
        return old;
      },
      { replace: true },
    );
  const shown = recent.data?.filter((p) => (!verdict || verdictOf(p.action) === verdict) && (!channel || p.channel === channel));

  return (
    <div className={styles.feed}>
      <div>
        <h1>{api.kind === 'live' ? 'Live payments' : 'Recorded payments'}</h1>
        <p className={styles.intro}>
          {api.kind === 'live' ? 'While you watch, the demo makes an invented payment every few seconds. About one in four is chosen from all stories, so there is far more fraud than in real life.' : 'One payment of each story. New ones arrive when the server is awake.'}
        </p>
      </div>
      <div className={styles.controls}>
        <label>
          Decision
          <select value={verdict} onChange={(e) => filter('verdict', e.target.value)}>
            <option value="">All</option>
            {VERDICTS.map((v) => (
              <option key={v} value={v}>
                {VERDICT_WORDS[v].done}
              </option>
            ))}
          </select>
        </label>
        <label>
          Payment type
          <select value={channel} onChange={(e) => filter('channel', e.target.value)}>
            <option value="">All</option>
            {CHANNELS.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {api.kind === 'live' && (
          <>
            <Button look="quiet" onClick={() => setPaused(!paused)}>
              {paused ? 'Continue' : 'Pause'}
            </Button>
            <p role="status" className={styles.state}>
              {paused ? 'Paused' : connected ? 'New payments appear on top' : 'Connecting…'}
            </p>
          </>
        )}
      </div>
      {recent.isError && <Failure error={recent.error} onRetry={() => void recent.refetch()} />}
      {recent.isPending && <Loading what="the payments" />}
      {shown?.length === 0 && (
        <Message title={recent.data?.length ? 'No payment fits this choice' : 'No payments yet'}>
          {recent.data?.length ? (
            <Button look="quiet" onClick={() => setSearch({}, { replace: true })}>
              Show all payments
            </Button>
          ) : (
            <p>The first one arrives in a few seconds.</p>
          )}
        </Message>
      )}
      {shown && shown.length > 0 && <Payments payments={shown} />}
    </div>
  );
}

function Payments({ payments }: { payments: readonly Payment[] }) {
  return (
    <table className={styles.table}>
      <caption className="visually-hidden">Payments, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Decision</th>
          <th scope="col">Payment</th>
          <th scope="col">Type</th>
          <th scope="col">Why</th>
          <th scope="col" className={styles.right}>
            Risk
          </th>
          <th scope="col" className={styles.right}>
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {payments.map((p) => {
          const verdict = verdictOf(p.action);
          return (
            <tr key={p.transactionId}>
              <td className={styles.verdict}>
                <span>
                  <VerdictSign verdict={verdict} />
                  {VERDICT_WORDS[verdict].done}
                </span>
              </td>
              <td className={styles.what}>
                <Link to={`/payments/${p.transactionId}`}>
                  {fromKobo(p.amountMinor)}, {p.merchantName}
                </Link>
              </td>
              <td className={styles.type}>{channelWords(p.channel)}</td>
              <td className={styles.why}>{reasonWords(p.reasonCodes)}</td>
              <td className={`${styles.risk} ${styles.right}`}>{p.riskScore}</td>
              <td className={`${styles.time} ${styles.right}`}>
                <time dateTime={p.decidedAt}>{TIME.format(new Date(p.decidedAt))}</time>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
