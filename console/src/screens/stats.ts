import type { Channel, HourCount, Payment } from '../api/types';
import { FULL } from '../ui/scale';
import type { Column } from '../ui/charts/VerdictColumns';
import { verdictOf, type Verdict } from '../words/verdicts';

export type Counts = Record<Verdict, number>;

const none = (): Counts => ({ approve: 0, 'extra-check': 0, review: 0, decline: 0 });
const add = (to: Counts, h: HourCount): Counts => ({ approve: to.approve + h.approved, 'extra-check': to['extra-check'] + h.extraCheck, review: to.review + h.review, decline: to.decline + h.declined });
export const sum = (c: Counts) => c.approve + c['extra-check'] + c.review + c.decline;

export const totals = (hours: readonly HourCount[]): Counts => hours.reduce(add, none());

const HOUR = 3_600_000;
const TIME = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** 24 columns that end with the current hour. An hour without payments is an empty place, not a missing one. */
export function byHour(hours: readonly HourCount[], now: number): Column[] {
  const last = Math.floor(now / HOUR);
  return Array.from({ length: 24 }, (_, i) => {
    const start = (last - 23 + i) * HOUR;
    const name = TIME.format(start);
    return { id: String(start), name: `${name} to ${TIME.format(start + HOUR)}`, ...((23 - i) % 4 === 0 && { tick: name }), counts: totals(hours.filter((h) => Date.parse(h.hour) === start)) };
  });
}

export function byChannel(hours: readonly HourCount[]): { channel: Channel; counts: Counts }[] {
  return [...new Set(hours.map((h) => h.channel))].map((channel) => ({ channel, counts: totals(hours.filter((h) => h.channel === channel)) })).toSorted((a, b) => sum(b.counts) - sum(a.counts));
}

const BIN = 50;
/** Where the scores fall. The last bin includes 1000 itself. */
export function byScore(payments: readonly Payment[]): Column[] {
  const bins = Array.from({ length: FULL / BIN }, (_, i): Column => ({ id: String(i * BIN), name: `${i * BIN} to ${(i + 1) * BIN - (i === FULL / BIN - 1 ? 0 : 1)} points`, ...(i % 4 === 0 && { tick: String(i * BIN) }), counts: none() }));
  for (const p of payments) {
    const bin = bins[Math.min(bins.length - 1, Math.floor(p.riskScore / BIN))];
    if (bin) bin.counts[verdictOf(p.action)]++;
  }
  return bins;
}

