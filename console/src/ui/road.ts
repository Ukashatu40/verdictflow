import type { Contribution, Decision } from '../api/types';
import { LIMITS } from '../generated/limits';
import type { Verdict } from '../words/verdicts';

export const FULL = 1000;

export interface Zone {
  verdict: Verdict;
  from: number;
  to: number;
}

/** The stretches of the road for one score profile. null for a profile this console does not know: then no limits are drawn. */
export function zones(profileId: string | undefined): Zone[] | null {
  const limits = profileId ? LIMITS[profileId] : undefined;
  if (!limits) return null;
  return [
    { verdict: 'approve', from: 0, to: limits.extraCheckFrom },
    { verdict: 'extra-check', from: limits.extraCheckFrom, to: limits.reviewFrom },
    { verdict: 'review', from: limits.reviewFrom, to: limits.declineFrom },
    { verdict: 'decline', from: limits.declineFrom, to: FULL },
  ];
}

export const zoneOf = (score: number, all: readonly Zone[]) => all.find((z) => score >= z.from && (score < z.to || z.to === FULL))?.verdict;

export type Engine = 'rules' | 'models' | 'graph';

const ENGINES: Partial<Record<NonNullable<Contribution['engine']>, Engine>> = { ENGINE_RULES: 'rules', ENGINE_ML: 'models', ENGINE_GRAPH: 'graph' };

export interface Part {
  engine: Engine;
  points: number;
  answered: boolean;
}

/** proto3 leaves out a zero, so a missing number is a zero and a missing "available" is a no. */
export function parts(decision: Decision): Part[] {
  return (decision.contributions ?? []).flatMap((c) => {
    const engine = c.engine && ENGINES[c.engine];
    return engine ? [{ engine, points: c.weightedContribution ?? 0, answered: c.available ?? false }] : [];
  });
}
