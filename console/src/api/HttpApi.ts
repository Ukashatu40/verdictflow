import type { components } from '../generated/console-api';
import { ApiError, type ConsoleApi, type FailureKind } from './ConsoleApi';
import { toCase, toHours, toModels, toRule, toRuleHits } from './mapping';
import type { CaseFile, Decision, Finding, Neighbourhood, Payment, RuleDefinition, Scenario, Warning } from './types';

type Schemas = components['schemas'];

/** A sleeping server needs about a minute to answer, so a request waits longer than usual. */
const WAIT_MS = 120_000;

const KINDS: Record<number, FailureKind> = { 404: 'missing', 409: 'conflict', 429: 'busy', 503: 'busy' };

const DISPOSITION: Record<Finding, Schemas['CaseDisposition']> = {
  fraud: 'CASE_DISPOSITION_CONFIRMED_FRAUD',
  honest: 'CASE_DISPOSITION_FALSE_POSITIVE',
  escalate: 'CASE_DISPOSITION_ESCALATED',
};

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

  neighbourhood(id: string): Promise<Neighbourhood> {
    return this.#ask(`/transactions/${encodeURIComponent(id)}/graph`);
  }

  async cases(): Promise<CaseFile[]> {
    return ((await this.#ask<Schemas['ListCasesResponse']>('/cases')).cases ?? []).map(toCase);
  }

  assign(file: CaseFile, analyst: string): Promise<CaseFile> {
    return this.#change(file, 'assignment', { analystId: analyst });
  }

  decide(file: CaseFile, finding: Finding, reason: string): Promise<CaseFile> {
    return this.#change(file, 'decision', { disposition: DISPOSITION[finding], justification: reason });
  }

  async rules() {
    return ((await this.#ask<Schemas['ListRulesResponse']>('/rules')).rules ?? []).map(toRule);
  }

  rule(id: string): Promise<RuleDefinition> {
    return this.#ask(`/rules/${encodeURIComponent(id)}`);
  }

  async hours() {
    return toHours(await this.#metrics('DASHBOARD_VIEW_FRAUD_STATISTICS'));
  }

  async ruleHits() {
    return toRuleHits(await this.#metrics('DASHBOARD_VIEW_RULE_EFFECTIVENESS'));
  }

  async models() {
    return toModels(await this.#metrics('DASHBOARD_VIEW_MODEL_PERFORMANCE'));
  }

  now() {
    return Date.now();
  }

  /** The browser connects again by itself when the stream ends or breaks. */
  watch(onPayment: (payment: Payment) => void, onConnection: (connected: boolean) => void): () => void {
    const stream = new EventSource(`${this.#base}/decisions/stream`);
    stream.addEventListener('open', () => onConnection(true));
    stream.addEventListener('error', () => onConnection(false));
    stream.addEventListener('decision', (e: MessageEvent<string>) => onPayment(JSON.parse(e.data) as Payment));
    return () => stream.close();
  }

  #metrics(view: Schemas['DashboardView']) {
    return this.#ask<Schemas['GetDashboardMetricsResponse']>(`/dashboard/metrics?view=${view}`);
  }

  async #change(file: CaseFile, what: 'assignment' | 'decision', body: object): Promise<CaseFile> {
    const answer = await this.#ask<Schemas['DecideCaseResponse']>(`/cases/${encodeURIComponent(file.id)}/${what}`, 'POST', { ...body, expectedVersion: file.version });
    return toCase(answer.case ?? {});
  }

  async #ask<T>(path: string, method = 'GET', body?: object): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.#base + path, { method, signal: AbortSignal.timeout(WAIT_MS), ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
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
