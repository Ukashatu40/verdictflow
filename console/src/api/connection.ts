import { ApiError, type ConsoleApi } from './ConsoleApi';

/**
 * connecting: just asked, nothing to show yet. waking: no quick answer, so the free server is starting; recorded decisions are
 * shown. live: the server answers. down: it did not answer for a long time. recorded: this console has no server.
 */
export type Status = 'connecting' | 'waking' | 'live' | 'down' | 'recorded';

export interface Timing {
  /** After this long without an answer the recording is shown. */
  patienceMs: number;
  /** After this long the server counts as down. */
  giveUpMs: number;
  /** Between two attempts after an error. */
  retryMs: number;
}

export const TIMING: Timing = { patienceMs: 1_500, giveUpMs: 240_000, retryMs: 5_000 };

/** Finds out whether the server answers, and keeps asking until it does. Notifies on every change. */
export class Connection {
  #status: Status;
  #listeners = new Set<() => void>();
  #attempt = 0;
  readonly #live: ConsoleApi | null;
  readonly #timing: Timing;

  constructor(live: ConsoleApi | null, timing: Timing = TIMING) {
    this.#live = live;
    this.#timing = timing;
    this.#status = live ? 'connecting' : 'recorded';
  }

  readonly status = (): Status => this.#status;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Safe to call again: an older attempt then ends without a word. */
  readonly start = async (): Promise<void> => {
    if (!this.#live) return;
    const attempt = ++this.#attempt;
    const begin = Date.now();
    this.#change(this.#status === 'down' ? 'waking' : 'connecting');
    const patience = setTimeout(() => attempt === this.#attempt && this.#status === 'connecting' && this.#change('waking'), this.#timing.patienceMs);
    while (attempt === this.#attempt) {
      try {
        await this.#live.scenarios();
        clearTimeout(patience);
        if (attempt === this.#attempt) this.#change('live');
        return;
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        if (attempt !== this.#attempt) return;
        this.#change(Date.now() - begin > this.#timing.giveUpMs ? 'down' : 'waking');
        await new Promise((resolve) => setTimeout(resolve, this.#timing.retryMs));
      }
    }
  };

  readonly stop = (): void => {
    this.#attempt++;
  };

  #change(status: Status) {
    if (status === this.#status) return;
    this.#status = status;
    for (const listener of this.#listeners) listener();
  }
}
