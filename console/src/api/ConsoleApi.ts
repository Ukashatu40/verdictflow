import type { Decision, Payment, Scenario, Warning } from './types';

/**
 * What the screens need. There are two adapters: HttpApi asks the server, RecordedApi answers from a file while the server
 * wakes up. The screens do not know which one is running.
 */
export interface ConsoleApi {
  readonly kind: 'live' | 'recorded';
  scenarios(): Promise<Scenario[]>;
  /** Plays a story and returns the id of its payment. */
  play(scenarioId: string): Promise<string>;
  payment(id: string): Promise<Payment>;
  decision(id: string): Promise<Decision>;
  /** null when the payment was approved: there is nothing to tell. */
  warning(id: string): Promise<Warning | null>;
  /** Newest first. */
  recentPayments(limit: number): Promise<Payment[]>;
  /** Calls {@link onPayment} for each new decision until the returned function is called. */
  watch(onPayment: (payment: Payment) => void, onConnection: (connected: boolean) => void): () => void;
}

export type FailureKind = 'unreachable' | 'busy' | 'missing' | 'broken';

export class ApiError extends Error {
  readonly kind: FailureKind;

  constructor(kind: FailureKind, message: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
  }
}
