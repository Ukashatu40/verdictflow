import { useState } from 'react';
import { Link } from 'react-router';
import type { Payment } from '../../api/types';
import { fromKobo } from '../../words/money';
import { clock } from '../../words/time';
import { VERDICT_WORDS, verdictOf } from '../../words/verdicts';
import { FULL } from '../scale';
import { Legend } from './VerdictColumns';
import styles from './Pulse.module.css';
import { Tip } from './Tip';

/** How many payments fit without becoming hairlines. A narrow screen shows the newest of them. */
export const BEATS = 72;
/** With fewer payments than this the field is not filled, or two lines would look like a barcode. */
const LEAST = 30;

/**
 * The heartbeat of the engine: one line per payment, in the order they were decided, as high as its risk. Honest payments run along
 * the floor and an attack stands out before anybody has read a word. The table of payments says the same for screen readers.
 */
export function Pulse({ payments, live }: { payments: readonly Payment[]; live: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const beats = payments.slice(0, BEATS).toReversed();
  const places = Math.max(beats.length, LEAST);
  const at = beats.findIndex((p) => p.transactionId === active);
  const shown = beats[at];
  return (
    <figure className={styles.pulse} aria-hidden="true">
      <Legend verdicts={['approve', 'extra-check', 'review', 'decline']} />
      <div className={styles.plot} onPointerLeave={() => setActive(null)}>
        {[0, 250, 500, 750, FULL].map((t) => (
          <div key={t} className={styles.line} style={{ bottom: `${(100 * t) / FULL}%` }}>
            <span>{t}</span>
          </div>
        ))}
        <div className={styles.beats}>
          {Array.from({ length: places - beats.length }, (_, i) => (
            <i key={i} className={styles.rest} />
          ))}
          {beats.map((p, i) => {
            const verdict = verdictOf(p.action);
            return (
              <Link
                key={p.transactionId}
                to={`/payments/${p.transactionId}`}
                tabIndex={-1} // for the pointer: with the keyboard one takes the table
                className={styles.beat}
                data-active={p.transactionId === active || undefined}
                data-newest={(live && i === beats.length - 1) || undefined}
                style={{ '--mark-colour': `var(--${verdict})` } as React.CSSProperties}
                onPointerEnter={() => setActive(p.transactionId)}
              >
                <span style={{ height: `${(100 * p.riskScore) / FULL}%` }} />
              </Link>
            );
          })}
        </div>
        {shown && (
          <Tip
            at={(places - beats.length + at + 0.5) / places}
            title={`${fromKobo(shown.amountMinor)} to ${shown.merchantName}`}
            rows={[
              { verdict: verdictOf(shown.action), name: VERDICT_WORDS[verdictOf(shown.action)].done, value: `${shown.riskScore} points` },
              { name: shown.city, value: clock(shown.decidedAt) },
            ]}
          />
        )}
      </div>
      <figcaption>
        <span>{beats[0] && beats.length === places ? clock(beats[0].decidedAt) : ''}</span>
        <span>One line per payment, as high as its risk</span>
        <span>{beats.at(-1) ? clock(beats.at(-1)?.decidedAt ?? '') : ''}</span>
      </figcaption>
    </figure>
  );
}
