import { Ban, Check, Eye, Fingerprint, type LucideIcon } from 'lucide-react';
import type { Priority } from '../api/types';
import { VERDICT_WORDS, type Verdict } from '../words/verdicts';
import styles from './Badge.module.css';

/** Four different shapes, so the verdict is readable without its colour. */
export const VERDICT_ICONS: Record<Verdict, LucideIcon> = { approve: Check, 'extra-check': Fingerprint, review: Eye, decline: Ban };

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const Icon = VERDICT_ICONS[verdict];
  return (
    <span className={`${styles.badge} ${styles[verdict]}`}>
      <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
      {VERDICT_WORDS[verdict].done}
    </span>
  );
}

const LEVELS: readonly Priority[] = ['low', 'medium', 'high', 'critical'];
const LEVEL_WORDS: Record<Priority, string> = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };

/** Priority of a case or severity of a rule. Bars instead of a colour: colours are for verdicts. */
export function Level({ level }: { level: Priority }) {
  return (
    <span className={styles.level}>
      <span className={styles.steps} aria-hidden="true">
        {LEVELS.map((l, i) => (
          <i key={l} data-on={i <= LEVELS.indexOf(level) || undefined} />
        ))}
      </span>
      {LEVEL_WORDS[level]}
    </span>
  );
}
