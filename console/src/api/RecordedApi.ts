import type { components } from '../generated/console-api';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import type { Decision, Payment, Scenario, Warning } from './types';

type Schemas = components['schemas'];

/** Written by scripts/record.mjs from a real run of the platform. */
export interface Recording {
  recordedAt: string;
  scenarios: Scenario[];
  runs: Record<string, { payment: Payment; score: Schemas['GetRiskScoreResponse']; warning: Schemas['CustomerWarning'] }>;
}

export class RecordedApi implements ConsoleApi {
  readonly kind = 'recorded';
  readonly #load: () => Promise<Recording>;

  constructor(load: () => Promise<Recording>) {
    this.#load = load;
  }

  async scenarios(): Promise<Scenario[]> {
    return (await this.#load()).scenarios;
  }

  async play(scenarioId: string): Promise<string> {
    const run = (await this.#load()).runs[scenarioId];
    if (!run) throw new ApiError('missing', 'This story is not in the recording');
    return run.payment.transactionId;
  }

  async payment(id: string): Promise<Payment> {
    return (await this.#find(id)).payment;
  }

  async decision(id: string): Promise<Decision> {
    const { explanation } = (await this.#find(id)).score;
    if (!explanation) throw new ApiError('missing', 'The recording has no explanation');
    return explanation;
  }

  async warning(id: string): Promise<Warning | null> {
    return (await this.#find(id)).warning.warning ?? null;
  }

  async recentPayments(limit: number): Promise<Payment[]> {
    const payments = Object.values((await this.#load()).runs).map((run) => run.payment);
    return payments.toSorted((a, b) => b.decidedAt.localeCompare(a.decidedAt)).slice(0, limit);
  }

  /** Nothing new happens in a recording. */
  watch(): () => void {
    return () => undefined;
  }

  async #find(id: string) {
    const run = Object.values((await this.#load()).runs).find((r) => r.payment.transactionId === id);
    if (!run) throw new ApiError('missing', 'This payment is not in the recording');
    return run;
  }
}
