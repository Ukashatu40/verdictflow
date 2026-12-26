import type { CaseFile, Decision, Finding, HourCount, ModelQuality, Neighbourhood, Payment, RuleDefinition, RuleHits, RuleInfo, Scenario, Warning } from './types';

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
  /** What the payment shares with others: devices, addresses, accounts. */
  neighbourhood(id: string): Promise<Neighbourhood>;

  /** Undecided cases first, the most urgent at the top. */
  cases(): Promise<CaseFile[]>;
  /** Both changes name the version that was read. A conflict means that somebody else was faster. */
  assign(file: CaseFile, analyst: string): Promise<CaseFile>;
  decide(file: CaseFile, finding: Finding, reason: string): Promise<CaseFile>;

  rules(): Promise<RuleInfo[]>;
  rule(id: string): Promise<RuleDefinition>;

  /** The last 24 hours. */
  hours(): Promise<HourCount[]>;
  ruleHits(): Promise<RuleHits[]>;
  models(): Promise<ModelQuality[]>;

  /** The moment that countdowns are counted from: now, or the time of the recording. */
  now(): number;
  /** Calls {@link onPayment} for each new decision until the returned function is called. */
  watch(onPayment: (payment: Payment) => void, onConnection: (connected: boolean) => void): () => void;
}

export type FailureKind = 'unreachable' | 'busy' | 'missing' | 'conflict' | 'read-only' | 'broken';

export class ApiError extends Error {
  readonly kind: FailureKind;

  constructor(kind: FailureKind, message: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
  }
}
