import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from './ApiProvider';
import { ApiError, type ConsoleApi } from './ConsoleApi';
import type { CaseFile, Decision, Finding, Payment, Warning } from './types';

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

export const useNeighbourhood = (id: string) => {
  const { api, recorded } = useAccess();
  return useQuery({
    queryKey: [api.kind, 'neighbourhood', id],
    queryFn: () => api.neighbourhood(id).catch((error: unknown) => (api === recorded ? Promise.reject(error) : recorded.neighbourhood(id).catch(() => Promise.reject(error)))),
  });
};

/** Lists and counts change while the console is open. The free server has a tenth of a processor, so they are asked for sparingly. */
const REFRESH_MS = 30_000;

function useChanging<T>(name: string, ask: (api: ConsoleApi) => Promise<T>) {
  const { api, status } = useAccess();
  return useQuery({
    queryKey: [api.kind, name],
    queryFn: () => ask(api),
    enabled: status !== 'connecting',
    staleTime: REFRESH_MS / 2,
    refetchInterval: api.kind === 'live' && REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

export const useCases = () => useChanging('cases', (api) => api.cases());
export const useHours = () => useChanging('hours', (api) => api.hours());
export const useRuleHits = () => useChanging('rule-hits', (api) => api.ruleHits());

export function useRules() {
  const { api, status } = useAccess();
  return useQuery({ queryKey: [api.kind, 'rules'], queryFn: () => api.rules(), enabled: status !== 'connecting' });
}

export function useRule(id: string) {
  const { api, status } = useAccess();
  return useQuery({ queryKey: [api.kind, 'rule', id], queryFn: () => api.rule(id), enabled: status !== 'connecting' });
}

export function useModels() {
  const { api, status } = useAccess();
  return useQuery({ queryKey: [api.kind, 'models'], queryFn: () => api.models(), enabled: status !== 'connecting' });
}

export type CaseChange = { file: CaseFile; analyst: string } | { file: CaseFile; finding: Finding; reason: string };

/** Puts the answer into the list at once. After a conflict the list is read again, because somebody else changed the case. */
export function useChangeCase() {
  const { api } = useAccess();
  const client = useQueryClient();
  const queryKey = [api.kind, 'cases'];
  return useMutation({
    mutationFn: (change: CaseChange) => ('analyst' in change ? api.assign(change.file, change.analyst) : api.decide(change.file, change.finding, change.reason)),
    onSuccess: (changed) => {
      client.setQueryData<CaseFile[]>(queryKey, (known) => known?.map((c) => (c.id === changed.id ? changed : c)));
      void client.invalidateQueries({ queryKey: [api.kind, 'rule-hits'] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.kind === 'conflict') void client.invalidateQueries({ queryKey });
    },
  });
}
