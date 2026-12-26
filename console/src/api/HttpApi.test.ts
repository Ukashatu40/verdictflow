import { afterEach, expect, test, vi } from 'vitest';
import { HttpApi } from './HttpApi';
import type { CaseFile } from './types';

afterEach(() => void vi.unstubAllGlobals());

function answer(body: unknown, status = 200) {
  const asked = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', asked);
  return asked;
}

test('a story is played with POST and gives the id of its payment', async () => {
  const asked = answer({ transactionId: 'p1' });
  expect(await new HttpApi('https://api.example/').play('sim swap')).toBe('p1');
  expect(asked.mock.calls[0]?.[0]).toBe('https://api.example/api/v1/scenarios/sim%20swap/runs');
  expect(asked.mock.calls[0]?.[1]?.method).toBe('POST');
});

test('an approved payment has no warning', async () => {
  answer({});
  expect(await new HttpApi('https://api.example').warning('p1')).toBeNull();
});

test.each([
  [404, 'missing'],
  [409, 'conflict'],
  [429, 'busy'],
  [503, 'busy'],
  [500, 'broken'],
])('status %i is "%s"', async (status, kind) => {
  answer({ code: 1, message: 'x' }, status);
  await expect(new HttpApi('https://api.example').scenarios()).rejects.toMatchObject({ kind });
});

test('no network is "unreachable", and a page instead of JSON is "broken"', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  await expect(new HttpApi('https://api.example').scenarios()).rejects.toMatchObject({ kind: 'unreachable' });
  answer('<html>starting</html>');
  await expect(new HttpApi('https://api.example').scenarios()).rejects.toMatchObject({ kind: 'broken' });
});

test('a change of a case names the version that the analyst saw', async () => {
  const asked = answer({ case: { caseId: 'c1', status: 'CASE_STATUS_RESOLVED', disposition: 'CASE_DISPOSITION_FALSE_POSITIVE', priority: 'CASE_PRIORITY_CRITICAL', version: '4' } });
  const seen = { id: 'c1', version: 3 } as CaseFile;
  expect(await new HttpApi('https://api.example').decide(seen, 'honest', 'USUAL_BEHAVIOUR')).toMatchObject({ status: 'resolved', finding: 'honest', priority: 'critical', version: 4 });
  expect(asked.mock.calls[0]?.[0]).toBe('https://api.example/api/v1/cases/c1/decision');
  expect(JSON.parse(String(asked.mock.calls[0]?.[1]?.body))).toEqual({ disposition: 'CASE_DISPOSITION_FALSE_POSITIVE', justification: 'USUAL_BEHAVIOUR', expectedVersion: 3 });
});
