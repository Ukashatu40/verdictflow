import type { components } from '../generated/console-api';
import { ApiError, type ConsoleApi, type FailureKind } from './ConsoleApi';
import type { Decision, Payment, Scenario, Warning } from './types';

type Schemas = components['schemas'];

/** A sleeping server needs about a minute to answer, so a request waits longer than usual. */
const WAIT_MS = 120_000;

const KINDS: Record<number, FailureKind> = { 404: 'missing', 429: 'busy', 503: 'busy' };

export class HttpApi implements ConsoleApi {
  readonly kind = 'live';
  readonly #base: string;

  constructor(origin: string) {
    this.#base = `${origin.replace(/\/$/, '')}/api/v1`;
  }

  async scenarios(): Promise<Scenario[]> {
    return (await this.#ask<Schemas['Scenarios']>('/scenarios')).scenarios;
  }

  async play(scenarioId: string): Promise<string> {
    const decision = await this.#ask<Decision>(`/scenarios/${encodeURIComponent(scenarioId)}/runs`, 'POST');
    if (!decision.transactionId) throw new ApiError('broken', 'The answer has no payment');
    return decision.transactionId;
  }

  payment(id: string): Promise<Payment> {
    return this.#ask(`/transactions/${encodeURIComponent(id)}`);
  }

  async decision(id: string): Promise<Decision> {
    const { explanation } = await this.#ask<Schemas['GetRiskScoreResponse']>(`/transactions/${encodeURIComponent(id)}/risk-score?includeExplanation=true`);
    if (!explanation) throw new ApiError('broken', 'The answer has no explanation');
    return explanation;
  }

  async warning(id: string): Promise<Warning | null> {
    return (await this.#ask<Schemas['CustomerWarning']>(`/transactions/${encodeURIComponent(id)}/warning`)).warning ?? null;
  }

  async recentPayments(limit: number): Promise<Payment[]> {
    return (await this.#ask<Schemas['FeedLines']>(`/decisions?limit=${limit}`)).decisions;
  }

  /** The browser connects again by itself when the stream ends or breaks. */
  watch(onPayment: (payment: Payment) => void, onConnection: (connected: boolean) => void): () => void {
    const stream = new EventSource(`${this.#base}/decisions/stream`);
    stream.addEventListener('open', () => onConnection(true));
    stream.addEventListener('error', () => onConnection(false));
    stream.addEventListener('decision', (e: MessageEvent<string>) => onPayment(JSON.parse(e.data) as Payment));
    return () => stream.close();
  }

  async #ask<T>(path: string, method = 'GET'): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.#base + path, { method, signal: AbortSignal.timeout(WAIT_MS) });
    } catch (cause) {
      throw new ApiError('unreachable', `The server did not answer (${cause instanceof Error ? cause.name : 'unknown'})`);
    }
    if (!response.ok) throw new ApiError(KINDS[response.status] ?? 'broken', `The server answered ${response.status}`);
    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError('broken', 'The answer could not be read');
    }
  }
}
