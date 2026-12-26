import type { Payment } from '../../api/types';
import { VERDICTS, verdictOf, type Verdict } from '../../words/verdicts';

export type SortKey = 'time' | 'amount' | 'risk';
export const PAGE = 25;

/** What the address says. Everything has a default, so an old or mistyped link still opens. */
export interface Selection {
  text: string;
  verdict: Verdict | 'all';
  channel: string;
  /** Only the last so many minutes; 0 is everything. */
  minutes: number;
  sort: SortKey;
  rising: boolean;
  page: number;
}

export function selectionOf(search: URLSearchParams): Selection {
  const sort = search.get('sort');
  return {
    text: search.get('q') ?? '',
    verdict: VERDICTS.find((v) => v === search.get('verdict')) ?? 'all',
    channel: search.get('channel') ?? '',
    minutes: Number(search.get('minutes')) || 0,
    sort: sort === 'amount' || sort === 'risk' ? sort : 'time',
    rising: search.get('order') === 'rising',
    page: Math.max(1, Math.floor(Number(search.get('page')) || 1)),
  };
}

const words = (p: Payment) => `${p.transactionId} ${p.merchantName} ${p.city} ${p.reasonCodes.join(' ')}`.toLowerCase();
const VALUES: Record<SortKey, (p: Payment) => number> = { time: (p) => Date.parse(p.decidedAt), amount: (p) => Number(p.amountMinor), risk: (p) => p.riskScore };

/** Everything but the verdict, so that the numbers beside the verdicts can be counted. */
export function matching(payments: readonly Payment[], { text, channel, minutes }: Selection, now: number): Payment[] {
  const wanted = text.toLowerCase().split(/\s+/).filter(Boolean);
  return payments.filter((p) => (!channel || p.channel === channel) && (!minutes || now - Date.parse(p.decidedAt) <= minutes * 60_000) && wanted.every((w) => words(p).includes(w)));
}

export function countByVerdict(payments: readonly Payment[]): Record<Verdict, number> {
  const counts: Record<Verdict, number> = { approve: 0, 'extra-check': 0, review: 0, decline: 0 };
  for (const p of payments) counts[verdictOf(p.action)]++;
  return counts;
}

export function pageOf(payments: readonly Payment[], { verdict, sort, rising, page }: Selection): { rows: Payment[]; all: number; pages: number; page: number } {
  const value = VALUES[sort];
  const chosen = payments.filter((p) => verdict === 'all' || verdictOf(p.action) === verdict).toSorted((a, b) => (rising ? value(a) - value(b) : value(b) - value(a)));
  const pages = Math.max(1, Math.ceil(chosen.length / PAGE));
  const at = Math.min(page, pages); // the list may have become shorter since the link was made
  return { rows: chosen.slice((at - 1) * PAGE, at * PAGE), all: chosen.length, pages, page: at };
}
