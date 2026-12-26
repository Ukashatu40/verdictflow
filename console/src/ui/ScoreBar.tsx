import type { Verdict } from '../words/verdicts';
import { FULL } from './scale';
import styles from './ScoreBar.module.css';

/** The verdict scale in the size of a table cell. */
export function ScoreBar({ score, verdict }: { score: number; verdict: Verdict }) {
  return (
    <span className={styles.score}>
      <span className={styles.number}>{score}</span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.fill} style={{ width: `${Math.max(1.5, (100 * score) / FULL)}%`, background: `var(--${verdict})` }} />
      </span>
    </span>
  );
}
