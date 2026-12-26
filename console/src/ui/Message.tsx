import type { ReactNode } from 'react';
import { ApiError } from '../api/ConsoleApi';
import { Button } from './Button';
import styles from './Message.module.css';

/** For an empty place: why it is empty and what to do. */
export function Message({ title, children, role }: { title: string; children?: ReactNode; role?: 'alert' | 'status' }) {
  return (
    <div className={styles.message} role={role}>
      <p className={styles.title}>{title}</p>
      {children}
    </div>
  );
}

const WORDS: Record<ApiError['kind'], [title: string, text: string]> = {
  unreachable: ['The server does not answer', 'It may be waking up, which takes about a minute. Check your connection if it lasts longer.'],
  busy: ['Too many requests', 'The free server handles only a few at a time. Wait a minute, then try again.'],
  missing: ['This payment is not here', 'The demo keeps payments for one day. Play a story to make a new one.'],
  broken: ['The server gave an answer that could not be used', 'Try again. If it happens again, the fault is in the demo, not on your side.'],
};

export function Failure({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const kind = error instanceof ApiError ? error.kind : 'broken';
  const [title, text] = WORDS[kind];
  return (
    <Message title={title} role="alert">
      <p>{text}</p>
      {onRetry && kind !== 'missing' && (
        <Button look="quiet" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Message>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <div className={styles.loading} role="status">
      Loading {what}…
    </div>
  );
}
