import type { RuleCondition, RuleDefinition, RuleTest } from '../api/types';
import { factOf, factWords } from './facts';

const CATEGORIES: Record<string, string> = {
  agent_banking: 'POS agents',
  amount: 'Amounts',
  behavioural: 'Habits',
  device_network: 'Devices',
  geographic: 'Places',
  merchant_category: 'Shops',
  transfer: 'Transfers',
  velocity: 'Speed',
  watchlist: 'Warning lists',
};
/** An unknown category is shown as it is written, only easier to read. */
export const categoryWords = (id: string) => CATEGORIES[id] ?? (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('_', ' ');

/** One line of a condition: what is looked at, how it is compared, and with what. */
export interface TestWords {
  what: string;
  how: string;
  limit: string;
}
export type ConditionWords = TestWords | { all: ConditionWords[] } | { any: ConditionWords[] };

const OPERATORS: Record<string, string> = { eq: 'is', neq: 'is not', gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most', between: 'between', in: 'is one of', not_in: 'is none of', regex: 'contains' };

/** The windows of configs/features/windows.yaml that a rule can count in. */
const STREAMS: Record<string, string> = {
  card_atm: ' at cash machines',
  card_cash_like: ' on things as good as cash',
  card_cash_out: ' taken out in cash',
  card_ecommerce: ' online',
  card_near_limit: ' just below the daily limit',
  card_ussd: ' over USSD',
  beneficiary_all: ' to the same account',
  merchant_low_value: ' with a tiny payment at the shop',
};
const COUNTED: Record<string, string> = { 'transaction.id': 'Payments', 'transaction.card': 'Different cards', 'transaction.merchant_id': 'Different shops', 'transaction.merchant_country': 'Different countries' };
const TOTALS: Record<string, string> = { sum: 'Total amount', min: 'Smallest amount', max: 'Largest amount' };

/** ISO 18245 codes that the rules name. */
const SHOPS: Record<string, string> = { '4829': 'money transfer', '5045': 'computers', '5722': 'household appliances', '5732': 'electronics', '6050': 'cash from a bank', '6051': 'currency and crypto', '7995': 'betting' };

function windowWords({ field, temporal_window: w }: RuleTest): string | null {
  if (!w) return null;
  const amount = Number.parseInt(w.duration, 10);
  const unit = { m: 'minute', h: 'hour', d: 'day' }[w.duration.slice(-1)] ?? w.duration.slice(-1);
  const time = amount % 60 === 0 && unit === 'minute' ? `${amount / 60} ${amount === 60 ? 'hour' : 'hours'}` : `${amount} ${unit}${amount === 1 ? '' : 's'}`;
  return `${w.aggregate === 'count' ? (COUNTED[field] ?? `Different ${field}`) : (TOTALS[w.aggregate] ?? w.aggregate)}${STREAMS[w.stream ?? ''] ?? ''} in ${time}`;
}

function limitWords(test: RuleTest): string {
  if (test.value_from) return factOf(test.value_from)?.[0].toLowerCase() ?? (test.value_from === 'profile.home_country' ? "the customer's own country" : test.value_from);
  if (test.field === 'transaction.mcc' && Array.isArray(test.value)) return test.value.map((code: string) => SHOPS[code] ?? code).join(', ');
  if (test.operator === 'regex') return String(test.value).replace('(?i)', '').replaceAll('|', ', ');
  const one = (value: unknown) => (test.temporal_window?.aggregate === 'count' ? String(value) : factWords(test.field, String(value)).value);
  if (test.field.endsWith('local_hour') && Array.isArray(test.value)) return `${String(test.value[0]).padStart(2, '0')}:00 and ${String(test.value[1]).padStart(2, '0')}:59`;
  return Array.isArray(test.value) ? test.value.map(one).join(', ') : one(test.value);
}

export function conditionWords(when: RuleCondition): ConditionWords {
  if ('and' in when) return { all: when.and.map(conditionWords) };
  if ('or' in when) return { any: when.or.map(conditionWords) };
  const other = /^rules\.(.+)\.triggered$/.exec(when.field)?.[1];
  if (other) return { what: `Rule ${other}`, how: 'also', limit: 'applies' };
  if (when.operator === 'eq' && typeof when.value === 'boolean') return { what: `${factWords(when.field, '').label}:`, how: '', limit: when.value ? 'yes' : 'no' };
  return { what: windowWords(when) ?? factWords(when.field, '').label, how: OPERATORS[when.operator] ?? when.operator, limit: limitWords(when) };
}

const SCOPES: Record<string, string> = { cardholder: 'customer', device: 'device', ip: 'internet address', network: 'internet address', merchant: 'shop', terminal: 'terminal', beneficiary: 'receiving account', agent: 'POS agent' };
export const scopeWords = (scope: string) => SCOPES[scope] ?? scope;

const CHECKS: Record<string, string> = { BIOMETRIC: 'fingerprint or face', CHALLENGE: 'question in the app', OTP: 'code', THREE_DS: 'check by the card issuer' };

export function actionWords(action: RuleDefinition['actions'][number]): string {
  switch (action.type) {
    case 'score_adjust':
      return `Adds up to ${action.delta ?? 0} points to the score of the rules`;
    case 'step_up_auth':
      return `Asks for an extra check: ${CHECKS[action.method ?? ''] ?? action.method ?? 'any'}`;
    case 'block':
      return 'Stops the payment, whatever the score is';
    case 'flag':
      return 'Marks the payment for later analysis';
    case 'notify':
      return 'Shows the customer a warning in the app';
    default:
      return action.type;
  }
}
