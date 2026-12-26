import type { components } from '../generated/console-api';

type Schemas = components['schemas'];

export type Scenario = Schemas['Scenario'];
export type Payment = Schemas['FeedLine'];
export type Warning = NonNullable<Schemas['CustomerWarning']['warning']>;
export type Decision = Schemas['RiskDecision'];
export type Action = Payment['action'];
export type Channel = Payment['channel'];
export type Contribution = NonNullable<Decision['contributions']>[number];
export type TriggeredRule = NonNullable<Decision['triggeredRules']>[number];
export type Neighbourhood = Schemas['Picture'];
export type GraphNode = Neighbourhood['nodes'][number];

/*
 * Below: the shapes of the screens. The messages of the platform are protobuf written as JSON: a zero, an empty text and a
 * missing value look the same there, and long numbers are texts. mapping.ts settles that once, at the edge.
 */

export type CaseStatus = 'open' | 'assigned' | 'escalated' | 'resolved';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type Severity = Priority;
export type Finding = 'fraud' | 'honest' | 'escalate';

export interface Deadline {
  id: string;
  what: string;
  dueAt: string;
  source: string;
}

export interface CaseFile {
  id: string;
  status: CaseStatus;
  priority: Priority;
  paymentId: string;
  cardMasked: string;
  amountMinor: string;
  merchant: string;
  score: number;
  openedAt: string;
  dueAt: string;
  assignee: string | null;
  finding: Finding | null;
  deadlines: Deadline[];
  /** A change must name the version it read. */
  version: number;
}

export interface RuleInfo {
  id: string;
  version: number;
  name: string;
  category: string;
  severity: Severity;
  author: string;
  effectiveFrom: string;
}

/** A condition as it stands in configs/rules/catalogue. */
export interface RuleTest {
  field: string;
  operator: string;
  value?: unknown;
  value_from?: string;
  temporal_window?: { aggregate: string; duration: string; distinct?: boolean; stream?: string };
}
export type RuleCondition = RuleTest | { and: RuleCondition[] } | { or: RuleCondition[] };

export interface RuleDefinition {
  rule_id: string;
  version: number;
  name: string;
  description: string;
  category: string;
  /** What the rule counts for: each customer, each device, ... */
  entity_scope: string;
  applies_to?: { channels?: string[] };
  when: RuleCondition;
  actions: { type: string; delta?: number; method?: string; channel?: string }[];
}

/** The payments of one hour in one channel. */
export interface HourCount {
  hour: string;
  channel: Channel;
  approved: number;
  extraCheck: number;
  review: number;
  declined: number;
  /** In kobo. */
  value: number;
  declinedValue: number;
}

export interface RuleHits {
  ruleId: string;
  hits: number;
  /** Only known for payments that an analyst has decided. */
  confirmedFraud: number;
  falseAlarms: number;
}

export interface ModelQuality {
  id: string;
  version: string;
  auc: number;
  recall: number;
  trainedOn: string;
}
