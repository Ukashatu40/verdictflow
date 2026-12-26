import { useAccess } from '../api/ApiProvider';
import type { Status } from '../api/connection';
import { Button } from './Button';
import styles from './ConnectionNotice.module.css';

const WORDS: Record<Status, string> = {
  connecting: '',
  live: '',
  waking: 'The free server is waking up, which takes about a minute. Until then you see recorded decisions.',
  down: 'The server does not answer. You see recorded decisions.',
  recorded: 'You see recorded decisions. This copy of the console has no server.',
};

export function ConnectionNotice() {
  const { status, tryAgain } = useAccess();
  return (
    <div role="status" className={WORDS[status] ? styles.notice : undefined}>
      {WORDS[status] && (
        <p>
          {status === 'waking' && <span className={styles.pulse} aria-hidden="true" />}
          {WORDS[status]}
        </p>
      )}
      {status === 'down' && (
        <Button look="quiet" onClick={tryAgain}>
          Try again
        </Button>
      )}
    </div>
  );
}
