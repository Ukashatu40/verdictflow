import { useQuery } from '@tanstack/react-query';
import { useAccess } from './ApiProvider';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import type { Decision, Payment, Warning } from './types';

/** Everything about one payment, and where it comes from. */
export interface Decided {
  payment: Payment;
  decision: Decision;
  warning: Warning | null;
  source: ConsoleApi['kind'];
}

async function decided(api: ConsoleApi, id: string): Promise<Decided> {
  const [payment, decision, warning] = await Promise.all([api.payment(id), api.decision(id), api.warning(id)]);
  return { payment, decision, warning, source: api.kind };
}

/** The kind of the API is part of every key, so recorded answers never pass for live ones. */
export function useScenarios() {
  const { api, status } = useAccess();
  return useQuery({ queryKey: [api.kind, 'scenarios'], queryFn: () => api.scenarios(), enabled: status !== 'connecting' });
}

/** A payment that the server does not know may be a recorded one: somebody played a story before the server was awake. */
export function useDecided(id: string) {
  const { api, recorded, status } = useAccess();
  return useQuery({
    queryKey: [api.kind, 'decided', id],
    queryFn: () =>
      decided(api, id).catch((error: unknown) => {
        if (error instanceof ApiError && error.kind === 'missing' && api !== recorded) return decided(recorded, id).catch(() => Promise.reject(error));
        throw error;
      }),
    enabled: status !== 'connecting',
  });
}
