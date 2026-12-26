import { useEffect, useState } from 'react';
import { useAccess } from '../api/ApiProvider';

/** The moment that ages and countdowns are counted from. Moves on only while the server is live. */
export function useNow(everyMs = 10_000): number {
  const { api } = useAccess();
  const [, tick] = useState(0);
  useEffect(() => {
    if (api.kind !== 'live') return;
    const timer = setInterval(() => tick((n) => n + 1), everyMs);
    return () => clearInterval(timer);
  }, [api, everyMs]);
  return api.now();
}
