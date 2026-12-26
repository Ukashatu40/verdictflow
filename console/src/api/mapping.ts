import type { components } from '../generated/console-api';
import type { CaseFile, CaseStatus, Finding, HourCount, ModelQuality, Priority, RuleHits, RuleInfo } from './types';

type Schemas = components['schemas'];

const STATUS: Record<Schemas['CaseStatus'], CaseStatus> = {
  CASE_STATUS_OPEN: 'open',
  CASE_STATUS_ASSIGNED: 'assigned',
  CASE_STATUS_IN_REVIEW: 'assigned',
  CASE_STATUS_ESCALATED: 'escalated',
  CASE_STATUS_RESOLVED: 'resolved',
};
const FINDING: Partial<Record<string, Finding>> = {
  CASE_DISPOSITION_CONFIRMED_FRAUD: 'fraud',
  CASE_DISPOSITION_FALSE_POSITIVE: 'honest',
  CASE_DISPOSITION_ESCALATED: 'escalate',
};
const LEVELS: readonly Priority[] = ['low', 'medium', 'high', 'critical'];

/** CASE_PRIORITY_HIGH and SEVERITY_HIGH are both "high". Something unknown counts as medium. */
const level = (name = ''): Priority => LEVELS.find((l) => name.endsWith(l.toUpperCase())) ?? 'medium';
const count = (n: string | undefined) => Number(n ?? 0);

export const toCase = (c: Schemas['Case']): CaseFile => ({
  id: c.caseId ?? '',
  status: STATUS[c.status ?? 'CASE_STATUS_OPEN'],
  priority: level(c.priority),
  paymentId: c.transactionId ?? '',
  cardMasked: c.cardMasked ?? '',
  amountMinor: String(c.amount?.amountMinor ?? 0),
  merchant: c.merchantName ?? '',
  score: c.riskScore ?? 0,
  openedAt: c.createdAt ?? '',
  dueAt: c.slaDueAt ?? '',
  assignee: c.assigneeId || null,
  finding: FINDING[c.disposition ?? ''] ?? null,
  deadlines: (c.deadlines ?? []).map((d) => ({ id: d.id ?? '', what: d.what ?? '', dueAt: d.dueAt ?? '', source: d.source ?? '' })),
  version: count(c.version),
});

export const toRule = (r: Schemas['RuleSummary']): RuleInfo => ({
  id: r.ruleId ?? '',
  version: r.version ?? 1,
  name: r.name ?? '',
  category: r.category ?? '',
  severity: level(r.severity),
  author: r.author ?? '',
  effectiveFrom: r.effectiveDate ?? '',
});

export const toHours = (m: Schemas['GetDashboardMetricsResponse']): HourCount[] =>
  (m.fraudStatistics?.buckets ?? []).map((b) => ({
    hour: b.bucketStart ?? '',
    channel: b.channel as HourCount['channel'],
    approved: count(b.approved),
    extraCheck: count(b.stepUp),
    review: count(b.manualReview),
    declined: count(b.declined),
    value: count(b.processedAmountMinor),
    declinedValue: count(b.declinedAmountMinor),
  }));

export const toRuleHits = (m: Schemas['GetDashboardMetricsResponse']): RuleHits[] =>
  (m.ruleEffectiveness?.rules ?? []).map((r) => ({ ruleId: r.ruleId ?? '', hits: count(r.triggerCount), confirmedFraud: count(r.truePositives), falseAlarms: count(r.falsePositives) }));

export const toModels = (m: Schemas['GetDashboardMetricsResponse']): ModelQuality[] =>
  (m.modelPerformance?.models ?? []).map((x) => ({ id: x.modelId ?? '', version: x.modelVersion ?? '', auc: x.auc ?? 0, recall: x.recall ?? 0, trainedOn: x.computedOn ?? '' }));
