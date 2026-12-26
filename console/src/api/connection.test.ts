import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import { Connection, type Status, TIMING } from './connection';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const server = (scenarios: ConsoleApi['scenarios']) => ({ scenarios }) as ConsoleApi;
const silent = () => Promise.reject(new ApiError('unreachable', 'no answer'));

function watched(live: ConsoleApi | null) {
  const connection = new Connection(live);
  const seen: Status[] = [connection.status()];
  connection.subscribe(() => seen.push(connection.status()));
  return { connection, seen };
}

test('a quick server is live without showing the recording', async () => {
  const { connection, seen } = watched(server(async () => []));
  await connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.patienceMs * 2);
  expect(seen).toEqual(['connecting', 'live']);
});

test('a sleeping server that holds the request is announced, then live', async () => {
  const { connection, seen } = watched(server(() => new Promise((resolve) => setTimeout(() => resolve([]), 60_000))));
  void connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.patienceMs);
  expect(seen).toEqual(['connecting', 'waking']);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(seen).toEqual(['connecting', 'waking', 'live']);
});

test('a network that swallows every request is not called a sleeping server for ever', async () => {
  const { connection, seen } = watched(server(() => new Promise<never>(() => {})));
  void connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.giveUpMs + TIMING.retryMs);
  expect(seen).toEqual(['connecting', 'waking', 'down']);
  connection.stop();
});

test('one lost request does not hide a server that is awake', async () => {
  const lost = new Promise<never>(() => {});
  const asked = vi.fn<ConsoleApi['scenarios']>(() => Promise.resolve([])).mockReturnValueOnce(lost);
  const { connection, seen } = watched(server(asked));
  void connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.retryMs);
  expect(seen).toEqual(['connecting', 'waking', 'live']);
  await vi.advanceTimersByTimeAsync(10 * TIMING.retryMs);
  expect(asked, 'nobody is asked once it is live').toHaveBeenCalledTimes(2);
});

test('a server that never answers is down, and is still asked', async () => {
  let up = false;
  const { connection, seen } = watched(server(() => (up ? Promise.resolve([]) : silent())));
  void connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.giveUpMs + 2 * TIMING.retryMs);
  expect(seen).toEqual(['connecting', 'waking', 'down']);
  up = true;
  await vi.advanceTimersByTimeAsync(TIMING.retryMs);
  expect(connection.status()).toBe('live');
});

test('starting twice, as React does in development, leaves one attempt', async () => {
  const asked = vi.fn<ConsoleApi['scenarios']>(silent);
  const { connection } = watched(server(asked));
  void connection.start();
  connection.stop();
  void connection.start();
  await vi.advanceTimersByTimeAsync(TIMING.retryMs);
  expect(asked).toHaveBeenCalledTimes(3); // both starts, and one repeat
  connection.stop();
});

test('without a server there is only the recording', async () => {
  const { connection, seen } = watched(null);
  await connection.start();
  expect(seen).toEqual(['recorded']);
});
