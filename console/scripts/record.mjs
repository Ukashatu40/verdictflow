// Plays every story on a running console-api and keeps the answers, with the cases, rules and numbers that belong to them. The console shows them, labelled as recorded, while the
// free server wakes up. Run it again when a story, a rule or a model changes:
//   npm run record -- http://localhost:8090
import { writeFile } from 'node:fs/promises';

const base = `${process.argv[2] ?? 'http://localhost:8090'}/api/v1`;
const ask = async (path, method = 'GET') => {
  const response = await fetch(base + path, { method });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.json();
};

const { scenarios } = await ask('/scenarios');
const runs = {};
for (const { id } of scenarios) {
  const decision = await ask(`/scenarios/${id}/runs`, 'POST');
  const payment = `/transactions/${decision.transactionId}`;
  runs[id] = { payment: await ask(payment), score: await ask(`${payment}/risk-score?includeExplanation=true`), warning: await ask(`${payment}/warning`), graph: await ask(`${payment}/graph`) };
}
const metric = (view) => ask(`/dashboard/metrics?view=DASHBOARD_VIEW_${view}`);
const metrics = { hours: await metric('FRAUD_STATISTICS'), ruleHits: await metric('RULE_EFFECTIVENESS'), models: await metric('MODEL_PERFORMANCE') };
const played = Object.values(runs).length;
const counted = (metrics.hours.fraudStatistics?.buckets ?? []).reduce((sum, b) => sum + Number(b.processed ?? 0), 0);
if (counted !== played) throw new Error(`The API already has ${counted - played} other payments. Record from an empty one, or the numbers will not match the payments.`);
const cases = await ask('/cases');
const rules = await ask('/rules');
const definitions = {};
for (const { ruleId } of rules.rules) definitions[ruleId] = await ask(`/rules/${ruleId}`);
const recording = { recordedAt: new Date().toISOString(), scenarios, runs, cases, rules, definitions, metrics };
await writeFile(new URL('../src/recorded/recording.json', import.meta.url), `${JSON.stringify(recording, null, 1)}\n`);
console.log(`${scenarios.length} stories recorded`);
