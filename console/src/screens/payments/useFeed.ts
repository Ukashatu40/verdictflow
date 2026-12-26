import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAccess } from '../../api/ApiProvider';
import type { Payment } from '../../api/types';
import { verdictOf } from '../../words/verdicts';

export const KEPT = 200;

/** Newest first, each payment once, and never more than fit on the page. */
export function merged(known: readonly Payment[], news: readonly Payment[]): Payment[] {
  const all = new Map([...news, ...known].map((p) => [p.transactionId, p]));
  return [...all.values()].toSorted((a, b) => b.decidedAt.localeCompare(a.decidedAt)).slice(0, KEPT);
}

function useVisible(): boolean {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

/**
 * The newest payments, kept up to date unless paused. A hidden page stops listening: the server makes payments only while
 * somebody watches, and it may sleep when nobody does.
 */
export function useFeed(paused: boolean) {
  const { api, status } = useAccess();
  const client = useQueryClient();
  const [connected, setConnected] = useState(false);
  const listening = useVisible() && !paused && api.kind === 'live';
  const key = [api.kind, 'recent'];
  const recent = useQuery({ queryKey: key, queryFn: () => api.recentPayments(KEPT), enabled: status !== 'connecting' });
  const loaded = recent.isSuccess;

  useEffect(() => {
    if (!listening || !loaded) return;
    const queryKey = [api.kind, 'recent'];
    const stop = api.watch(
      (payment) => {
        client.setQueryData<Payment[]>(queryKey, (known = []) => merged(known, [payment]));
        // It has just become a case, so the queue is out of date.
        if (verdictOf(payment.action) === 'review') void client.invalidateQueries({ queryKey: [api.kind, 'cases'] });
      },
      (open) => {
        setConnected(open);
        // What happened while nobody listened. A failure is no loss: the stream goes on.
        if (open) void api.recentPayments(KEPT).then((news) => client.setQueryData<Payment[]>(queryKey, (known = []) => merged(known, news)), () => undefined);
      },
    );
    return () => {
      stop();
      setConnected(false);
    };
  }, [api, client, listening, loaded]);

  return { recent, connected: listening && connected };
}
