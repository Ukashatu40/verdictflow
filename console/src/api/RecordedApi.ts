import type { components } from '../generated/console-api';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import { toCase, toHours, toModels, toRule, toRuleHits } from './mapping';
import type { Decision, Neighbourhood, Payment, RuleDefinition, Scenario, Warning } from './types';

type Schemas = components['schemas'];

/** Written by scripts/record.mjs from a real run of the platform. */
export interface Recording {
  recordedAt: string;
  scenarios: Scenario[];
  runs: Record<string, { payment: Payment; score: Schemas['GetRiskScoreResponse']; warning: Schemas['CustomerWarning']; graph: Neighbourhood }>;
  cases: Schemas['ListCasesResponse'];
  rules: Schemas['ListRulesResponse'];
  definitions: Record<string, RuleDefinition>;
  metrics: Record<'hours' | 'ruleHits' | 'models', Schemas['GetDashboardMetricsResponse']>;
}

export class RecordedApi implements ConsoleApi {
  readonly kind = 'recorded';
  readonly #load: () => Promise<Recording>;

  #recordedAt = Date.now();

  constructor(load: () => Promise<Recording>) {
    this.#load = async () => {
      const recording = await load();
      this.#recordedAt = Date.parse(recording.recordedAt);
      return recording;
    };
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

  async neighbourhood(id: string): Promise<Neighbourhood> {
    return (await this.#find(id)).graph;
  }

  async cases() {
    return ((await this.#load()).cases.cases ?? []).map(toCase);
  }

  assign(): Promise<never> {
    return this.#refuse();
  }

  decide(): Promise<never> {
    return this.#refuse();
  }

  async rules() {
    return ((await this.#load()).rules.rules ?? []).map(toRule);
  }

  async rule(id: string): Promise<RuleDefinition> {
    const definition = (await this.#load()).definitions[id];
    if (!definition) throw new ApiError('missing', 'This rule is not in the recording');
    return definition;
  }

  async hours() {
    return toHours((await this.#load()).metrics.hours);
  }

  async ruleHits() {
    return toRuleHits((await this.#load()).metrics.ruleHits);
  }

  async models() {
    return toModels((await this.#load()).metrics.models);
  }

  now() {
    return this.#recordedAt;
  }

  /** Nothing new happens in a recording. */
  watch(): () => void {
    return () => undefined;
  }

  #refuse() {
    return Promise.reject(new ApiError('read-only', 'A recording cannot be changed'));
  }

  async #find(id: string) {
    const run = Object.values((await this.#load()).runs).find((r) => r.payment.transactionId === id);
    if (!run) throw new ApiError('missing', 'This payment is not in the recording');
    return run;
  }
}
