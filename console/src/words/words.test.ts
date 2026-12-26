import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { expect, test } from 'vitest';
import { factOf, factWords, patternWords, ruleFacts } from './facts';
import { fromKobo } from './money';
import type { RuleDefinition } from '../api/types';
import { CALLS, SERVICES, TOPICS } from '../generated/architecture';
import { PLACES } from '../screens/services/map';
import { ANALYSTS, FINDING_WORDS, REASON_WORDS } from './cases';
import { actionWords, categoryWords, conditionWords, scopeWords } from './rules';
import { SERVICE_WORDS } from './services';
import { span } from './time';
import { reasonWords, verdictOf } from './verdicts';

const configs = '../configs';

test('every feature of the models has words', async () => {
  const { features } = parse(await readFile(`${configs}/ml/features.yaml`, 'utf8')) as { features: { name: string }[] };
  expect(features.length).toBeGreaterThan(40);
  expect(features.map((f) => f.name).filter((name) => !factOf(name))).toEqual([]);
});

test('everything a rule compares has words', async () => {
  const folder = `${configs}/rules/catalogue`;
  const files = await Promise.all((await readdir(folder)).filter((f) => f.endsWith('.yaml')).map((f) => readFile(`${folder}/${f}`, 'utf8')));
  const { features } = parse(await readFile(`${configs}/features/windows.yaml`, 'utf8')) as { features: { name: string }[] };
  const used = files.join('\n');
  const fields = [...used.matchAll(/\b(?:field|value_field|fact): ([a-z_0-9.]+)/g)].map((m) => m[1] ?? '').filter((f) => !f.startsWith('rules.'));
  const counted = features.map((f) => f.name).filter((name) => new RegExp(`\\b${name}\\b`).test(used));
  const missing = [...new Set([...fields, ...counted])].filter((name) => !factOf(name));
  // names of single payments, cards and shops are never a reason that is shown
  expect(missing.filter((m) => m !== 'transaction.card' && m !== 'transaction.id')).toEqual([]);
});

test('every pattern of the graph has words', async () => {
  const text = await readFile(`${configs}/graph/policy.yaml`, 'utf8');
  const ids = [...text.matchAll(/^ {2}(GT-\d+):/gm)].map((m) => m[1] ?? '');
  expect(ids.length).toBeGreaterThan(0);
  expect(ids.filter((id) => !patternWords(id))).toEqual([]);
});

test.each([
  ['days_since_sim_change', '1.0', '1 day'],
  ['card_age_days', '900', '2 years'],
  ['amount_sum_1h', '450000.0', '₦450,000'],
  ['is_new_device', '1.0', 'yes'],
  ['device_match_score', '0.2', '20%'],
  ['meters_from_registered_place', '2000.0', '2 km'],
  ['seconds_since_previous', '300.0', '5 minutes'],
  ['local_hour', '2.0', '02:00 to 02:59'],
  ['beneficiary_age_days', 'none', 'does not apply'],
  ['something_new', '7', '7'],
])('%s %s reads "%s"', (name, raw, words) => {
  expect(factWords(name, raw).value).toBe(words);
});

test('a rule that builds on another rule does not show the pointer', () => {
  expect(ruleFacts({ 'derived.is_anonymous_ip': 'true', 'rules.DEV-001.triggered': 'true' })).toEqual([{ label: 'Hides where it is', value: 'yes' }]);
});

test('amounts, reasons and unknown answers', () => {
  expect(fromKobo('15000000')).toBe('₦150,000');
  expect(reasonWords([])).toBe('Nothing unusual');
  expect(reasonWords(['RULE_TRF-001', 'ML_SCORE_RAISED'])).toBe('Rule TRF-001 + models');
  expect(reasonWords(['RULE_VEL-004', 'RULE_VEL-005', 'GRAPH_GT-04'])).toBe('Rules VEL-004, VEL-005 + graph');
  expect(verdictOf(undefined)).toBe('review');
});

const catalogue = async () => {
  const folder = `${configs}/rules/catalogue`;
  const files = await Promise.all((await readdir(folder)).filter((f) => f.endsWith('.yaml')).map((f) => readFile(`${folder}/${f}`, 'utf8')));
  return files.flatMap((f) => (parse(f) as { rules: RuleDefinition[] }).rules);
};

test('every rule can be read without the names of the platform', async () => {
  const rules = await catalogue();
  expect(rules.length).toBeGreaterThan(20);
  for (const rule of rules) {
    const text = JSON.stringify([conditionWords(rule.when), rule.actions.map(actionWords), scopeWords(rule.entity_scope), categoryWords(rule.category)]);
    expect(text, `${rule.rule_id}`).not.toMatch(/undefined|NaN|[a-z]_[a-z]|transaction\.|derived\.|BIOMETRIC|CHALLENGE|OTP/);
  }
});

test('conditions read as sentences', () => {
  expect(conditionWords({ field: 'transaction.id', temporal_window: { aggregate: 'count', duration: '60m', stream: 'card_ussd' }, operator: 'gte', value: 3 })).toEqual({ what: 'Payments over USSD in 1 hour', how: 'at least', limit: '3' });
  expect(conditionWords({ field: 'transaction.amount', operator: 'gt', value: 20000 })).toEqual({ what: 'Amount', how: 'more than', limit: '₦20,000' });
  expect(conditionWords({ field: 'derived.local_hour', operator: 'between', value: [0, 5] }).valueOf()).toMatchObject({ limit: '00:00 and 05:59' });
  expect(conditionWords({ field: 'rules.DEV-001.triggered', operator: 'eq', value: true })).toMatchObject({ what: 'Rule DEV-001' });
});

test('every service has words and a place on the map', () => {
  for (const { id } of SERVICES) {
    expect(SERVICE_WORDS[id], `${id}`).toBeTruthy();
    expect(PLACES[id], `${id}`).toBeTruthy();
  }
  const known = new Set(SERVICES.map((s) => s.id));
  expect([...CALLS.flatMap((c) => [c.from, c.to]), ...TOPICS.flatMap((t) => [...t.from, ...t.to])].filter((id) => !known.has(id))).toEqual([]);
});

test('analysts and reasons are those that the server accepts', async () => {
  const java = await readFile('../platform/console-api/src/main/java/io/verdictflow/console/application/ReviewCases.java', 'utf8');
  for (const { id } of ANALYSTS) expect(java).toContain(`"${id}"`);
  const offered = Object.values(FINDING_WORDS).flatMap((f) => f.reasons);
  expect(offered.toSorted()).toEqual(Object.keys(REASON_WORDS).toSorted());
  for (const reason of offered) expect(java).toContain(`"${reason}"`);
});

test.each([[30_000, 'under a minute'], [59 * 60_000, '59 min'], [125 * 60_000, '2 h 5 min'], [72 * 3_600_000, '3 days']])('%i ms is "%s"', (ms, words) => {
  expect(span(ms)).toBe(words);
});
