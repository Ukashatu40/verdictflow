// Plays every story on a running console-api and keeps the answers. The console shows them, labelled as recorded, while the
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
  runs[id] = { payment: await ask(payment), score: await ask(`${payment}/risk-score?includeExplanation=true`), warning: await ask(`${payment}/warning`) };
}
const recording = { recordedAt: new Date().toISOString(), scenarios, runs };
await writeFile(new URL('../src/recorded/recording.json', import.meta.url), `${JSON.stringify(recording, null, 1)}\n`);
console.log(`${scenarios.length} stories recorded`);
