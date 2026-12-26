import { readdir, readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { expect, test } from 'vitest';
import { factOf, factWords, patternWords, ruleFacts } from './facts';
import { fromKobo } from './money';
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
