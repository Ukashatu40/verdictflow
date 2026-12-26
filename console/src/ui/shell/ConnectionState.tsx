import { useAccess } from '../../api/ApiProvider';
import type { Status } from '../../api/connection';
import styles from './ConnectionState.module.css';

const WORDS: Record<Status, [short: string, long: string]> = {
  connecting: ['Connecting', ''],
  live: ['Live', 'The server answers. What you see is happening now.'],
  waking: ['Waking up', 'The free server is waking up, which takes about a minute. Until then you see recorded decisions.'],
  down: ['No server', 'The server cannot be reached from this connection. Another network may help. You see recorded decisions.'],
  recorded: ['Recorded', 'You see recorded decisions. This copy of the console has no server.'],
};

/** Whether the numbers on the screen are live. Always visible, because everything else depends on it. */
export function ConnectionState() {
  const { status, tryAgain } = useAccess();
  const [short, long] = WORDS[status];
  return (
    <div className={styles.connection}>
      <p role="status" className={styles.state} data-status={status} title={long}>
        <i aria-hidden="true" />
        {short}
      </p>
      {status !== 'live' && long && (
        <div className={styles.note}>
          <p>{long}</p>
          {status === 'down' && (
            <button type="button" onClick={tryAgain}>
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
