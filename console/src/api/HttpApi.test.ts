import { afterEach, expect, test, vi } from 'vitest';
import { HttpApi } from './HttpApi';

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
