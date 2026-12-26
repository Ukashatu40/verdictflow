import { ArrowDown, ArrowUp } from 'lucide-react';
import { Link } from 'react-router';
import type { Payment } from '../../api/types';
import { VerdictBadge } from '../../ui/Badge';
import { ChannelIcon } from '../../ui/ChannelIcon';
import { ScoreBar } from '../../ui/ScoreBar';
import { fromKobo } from '../../words/money';
import { clock } from '../../words/time';
import { channelWords, reasonWords, verdictOf } from '../../words/verdicts';
import styles from './PaymentTable.module.css';
import type { SortKey } from './select';

interface Sorting {
  key: SortKey;
  rising: boolean;
  onSort: (key: SortKey) => void;
}

/** A row lights up for a moment when its payment has just been decided. */
const FRESH_MS = 6_000;

export function PaymentTable({ payments, now, sorting, short }: { payments: readonly Payment[]; /** Leave it out where nothing arrives. */ now?: number | undefined; sorting?: Sorting; short?: boolean }) {
  const head = (key: SortKey, name: string, className?: string) => (
    <th scope="col" className={className} aria-sort={sorting?.key === key ? (sorting.rising ? 'ascending' : 'descending') : undefined}>
      {sorting ? (
        <button type="button" onClick={() => sorting.onSort(key)}>
          {name}
          {sorting.key === key && (sorting.rising ? <ArrowUp size={13} aria-hidden="true" /> : <ArrowDown size={13} aria-hidden="true" />)}
        </button>
      ) : (
        name
      )}
    </th>
  );
  return (
    <table className={styles.table} data-short={short || undefined}>
      <caption className="visually-hidden">Payments and their decisions</caption>
      <thead>
        <tr>
          {head('time', 'Time', styles.time)}
          <th scope="col" className={styles.reference}>
            Reference
          </th>
          <th scope="col" className={styles.shop}>
            Paid to
          </th>
          <th scope="col" className={styles.type}>
            Type
          </th>
          {head('amount', 'Amount', styles.amount)}
          {head('risk', 'Risk', styles.risk)}
          <th scope="col" className={styles.verdict}>
            Decision
          </th>
          <th scope="col" className={styles.why}>
            Found by
          </th>
        </tr>
      </thead>
      <tbody>
        {payments.map((p) => {
          const verdict = verdictOf(p.action);
          return (
            <tr key={p.transactionId} data-fresh={(now !== undefined && now - Date.parse(p.decidedAt) < FRESH_MS) || undefined}>
              <td className={styles.time}>
                <time dateTime={p.decidedAt}>{clock(p.decidedAt)}</time>
              </td>
              <td className={styles.reference}>
                <Link to={`/payments/${p.transactionId}`} className="mono" aria-label={`Payment ${p.transactionId.slice(0, 8)}, ${fromKobo(p.amountMinor)} to ${p.merchantName}`}>
                  {p.transactionId.slice(0, 8)}
                </Link>
              </td>
              <td className={styles.shop}>
                <div>
                  <ChannelIcon channel={p.channel} />
                  {p.merchantName}
                  <span>{p.city}</span>
                </div>
              </td>
              <td className={styles.type}>{channelWords(p.channel)}</td>
              <td className={styles.amount}>{fromKobo(p.amountMinor)}</td>
              <td className={styles.risk}>
                <ScoreBar score={p.riskScore} verdict={verdict} />
              </td>
              <td className={styles.verdict}>
                <VerdictBadge verdict={verdict} />
              </td>
              <td className={styles.why}>{reasonWords(p.reasonCodes)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
