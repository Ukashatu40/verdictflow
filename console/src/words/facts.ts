import { naira, number } from './money';

type Unit = 'naira' | 'count' | 'days' | 'seconds' | 'metres' | 'km' | 'speed' | 'times' | 'yes-no' | 'share' | 'hour' | 'spread' | 'text';

/** The names of the platform in words a visitor understands: features of the models and fields of the rules. facts.test.ts finds a missing one. */
const FACTS: Record<string, [label: string, unit: Unit]> = {
  amount: ['Amount', 'naira'],
  is_ecommerce: ['Paid online', 'yes-no'],
  is_atm: ['Cash machine', 'yes-no'],
  is_transfer: ['Bank transfer', 'yes-no'],
  is_ussd: ['USSD', 'yes-no'],
  is_agent_pos: ['POS agent', 'yes-no'],
  is_cash_like_mcc: ['Shop that sells something as good as cash', 'yes-no'],
  is_electronics_mcc: ['Electronics shop', 'yes-no'],
  local_hour: ['Time of day', 'hour'],
  is_weekend: ['Weekend', 'yes-no'],
  is_international: ['Paid abroad', 'yes-no'],
  avg_amount_90d: ['Usual amount', 'naira'],
  stddev_amount_90d: ['Usual variation of amounts', 'naira'],
  card_age_days: ['Age of the card', 'days'],
  is_unusual_hour: ['Unusual hour for this customer', 'yes-no'],
  ecom_share_90d: ['Usual share of online payments', 'share'],
  is_new_country: ['First payment in this country', 'yes-no'],
  is_new_mcc: ['First payment at this kind of shop', 'yes-no'],
  txn_count_1m: ['Payments in the last minute', 'count'],
  txn_count_5m: ['Payments in 5 minutes', 'count'],
  txn_count_10m: ['Payments in 10 minutes', 'count'],
  txn_count_30m: ['Payments in 30 minutes', 'count'],
  txn_count_60m: ['Payments in an hour', 'count'],
  amount_sum_1h: ['Spent in an hour', 'naira'],
  amount_sum_6h: ['Spent in 6 hours', 'naira'],
  amount_sum_12h: ['Spent in 12 hours', 'naira'],
  amount_sum_24h: ['Spent in 24 hours', 'naira'],
  amount_min_24h: ['Smallest payment in 24 hours', 'naira'],
  distinct_merchants_30m: ['Different shops in 30 minutes', 'count'],
  distinct_merchants_60m: ['Different shops in an hour', 'count'],
  distinct_countries_24h: ['Different countries in 24 hours', 'count'],
  atm_distinct_countries_60m: ['Countries with a cash withdrawal in an hour', 'count'],
  ecom_count_24h: ['Online payments in 24 hours', 'count'],
  cash_like_sum_24h: ['Spent on things as good as cash in 24 hours', 'naira'],
  device_distinct_cards_60m: ['Cards used on this device in an hour', 'count'],
  ip_distinct_cards_10m: ['Cards from this internet address in 10 minutes', 'count'],
  terminal_distinct_cards_60m: ['Cards at this terminal in an hour', 'count'],
  merchant_low_value_cards_10m: ['Cards with a tiny payment at this shop in 10 minutes', 'count'],
  km_from_previous: ['Distance from the last payment', 'km'],
  km_from_home: ['Distance from home', 'km'],
  implied_speed_kmh: ['Speed needed since the last payment', 'speed'],
  device_match_score: ['How well the device matches the known one', 'share'],
  is_new_device: ['New device', 'yes-no'],
  is_rooted: ['Device with its protection removed', 'yes-no'],
  is_anonymous_ip: ['Hides where it is', 'yes-no'],
  amount_zscore_90d: ['Above the usual amount', 'spread'],
  amount_ratio_90d: ['Compared with the usual amount', 'times'],
  seconds_since_previous: ['Time since the last payment', 'seconds'],
  is_new_beneficiary: ['First payment to this account', 'yes-no'],
  beneficiary_age_days: ['Age of the receiving account', 'days'],
  beneficiary_payers_60m: ['People who paid this account in an hour', 'count'],
  beneficiary_payers_24h: ['People who paid this account in 24 hours', 'count'],
  transfer_sum_24h: ['Sent in 24 hours', 'naira'],
  ussd_count_60m: ['USSD transfers in an hour', 'count'],
  near_limit_count_24h: ['Transfers just below the daily limit', 'count'],
  days_since_sim_change: ['Since the SIM card was changed', 'days'],
  meters_from_registered_place: ['POS terminal is away from its registered place by', 'metres'],
  cash_out_sum_24h: ['Cash taken out in 24 hours', 'naira'],
  cash_out_sum_7d: ['Cash taken out in 7 days', 'naira'],
  agent_cash_out_sum_24h: ['Cash paid out by this agent in 24 hours', 'naira'],
  ip_listed: ['Internet address on a warning list', 'yes-no'],
  merchant_listed: ['Shop on a warning list', 'yes-no'],
  card_status: ['Card status', 'text'],
  merchant_country_risk: ['Risk of the country', 'text'],
  merchant_country: ['Country', 'text'],
  merchant_id: ['Shop', 'text'],
  product_type: ['Kind of card', 'text'],
  mcc: ['Kind of shop', 'text'],
  browser: ['Browser', 'text'],
};

/** Fields that the rules call differently from the models. */
const ALIASES: Record<string, string> = {
  'beneficiary.account_age_days': 'beneficiary_age_days',
  'beneficiary.is_new': 'is_new_beneficiary',
  'device.is_new': 'is_new_device',
  'sim.days_since_change': 'days_since_sim_change',
};

export const factOf = (name: string) => FACTS[ALIASES[name] ?? name.slice(name.indexOf('.') + 1)];

const plural = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;

function duration(seconds: number): string {
  if (seconds < 120) return plural(Math.round(seconds), 'second', 'seconds');
  if (seconds < 7200) return plural(Math.round(seconds / 60), 'minute', 'minutes');
  return plural(Math.round(seconds / 3600), 'hour', 'hours');
}

function valueWords(raw: string, unit: Unit): string {
  if (raw === 'none' || raw === '') return 'does not apply';
  if (raw === 'true') return 'yes';
  if (raw === 'false') return 'no';
  const n = Number(raw);
  if (unit === 'text' || Number.isNaN(n)) return raw;
  switch (unit) {
    case 'naira':
      return naira(n);
    case 'count':
      return number(n);
    case 'days':
      return n >= 730 ? `${number(Math.floor(n / 365))} years` : plural(n, 'day', 'days');
    case 'seconds':
      return duration(n);
    case 'metres':
      return n >= 1000 ? `${number(n / 1000)} km` : `${number(n)} m`;
    case 'km':
      return `${number(n)} km`;
    case 'speed':
      return `${number(n)} km/h`;
    case 'times':
      return `${number(n)} times`;
    case 'yes-no':
      return n === 1 ? 'yes' : 'no';
    case 'share':
      return `${Math.round(n * 100)}%`;
    case 'hour':
      return `${String(n).padStart(2, '0')}:00 to ${String(n).padStart(2, '0')}:59`;
    case 'spread':
      return `${number(n)} times the usual variation`;
  }
}

export interface Fact {
  label: string;
  value: string;
}

/** An unknown name is shown as it is: better than hiding a reason. */
export function factWords(name: string, raw: string): Fact {
  const [label, unit] = factOf(name) ?? [name, 'text' as const];
  return { label, value: valueWords(raw, unit) };
}

/** What a rule compared, without the parts that only point to another rule. */
export const ruleFacts = (matched: Record<string, string> | undefined): Fact[] =>
  Object.entries(matched ?? {})
    .filter(([name]) => !name.startsWith('rules.'))
    .map(([name, raw]) => factWords(name, raw));

/** The patterns of configs/graph/policy.yaml. */
const PATTERNS: Record<string, string> = {
  'GT-01': 'One device or address buys with stolen cards and has the goods sent to others.',
  'GT-02': 'Several invented customers share the same details.',
  'GT-03': 'Many people pay one account, and the money goes straight on to another.',
  'GT-04': 'One device is used for many cards.',
};

export const patternWords = (templateId: string) => PATTERNS[templateId];
