import { span } from '../words/time';
import styles from './Countdown.module.css';

const SOON_MS = 10 * 60_000;

/** The time left until a deadline, in words, so that it does not depend on a colour. */
export function Countdown({ dueAt, now }: { dueAt: string; now: number }) {
  const left = Date.parse(dueAt) - now;
  return (
    <time dateTime={dueAt} className={styles.countdown} data-state={left < 0 ? 'late' : left < SOON_MS ? 'soon' : undefined}>
      {left < 0 ? `${span(left)} late` : `${span(left)} left`}
    </time>
  );
}
