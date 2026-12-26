import type { Channel, HourCount, Payment } from '../api/types';
import { FULL } from '../ui/scale';
import type { Town } from '../ui/charts/TownMap';
import type { Column } from '../ui/charts/VerdictColumns';
import { verdictOf, type Verdict } from '../words/verdicts';

export type Counts = Record<Verdict, number>;

const none = (): Counts => ({ approve: 0, 'extra-check': 0, review: 0, decline: 0 });
const add = (to: Counts, h: HourCount): Counts => ({ approve: to.approve + h.approved, 'extra-check': to['extra-check'] + h.extraCheck, review: to.review + h.review, decline: to.decline + h.declined });
export const sum = (c: Counts) => c.approve + c['extra-check'] + c.review + c.decline;

export const totals = (hours: readonly HourCount[]): Counts => hours.reduce(add, none());

const HOUR = 3_600_000;
const TIME = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** The hours before the first payment say nothing, but fewer columns than this look like a mistake. */
const LEAST = 8;

/** 24 columns that end with the current hour. An hour without payments is an empty place, not a missing one, unless it is before the first payment. */
export function byHour(hours: readonly HourCount[], now: number): Column[] {
  const last = Math.floor(now / HOUR);
  const all = Array.from({ length: 24 }, (_, i): Column => {
    const start = (last - 23 + i) * HOUR;
    const name = TIME.format(start);
    return { id: String(start), name: `${name} to ${TIME.format(start + HOUR)}`, ...((23 - i) % 4 === 0 && { tick: name }), counts: totals(hours.filter((h) => Date.parse(h.hour) === start)) };
  });
  const first = all.findIndex((c) => sum(c.counts) > 0);
  return all.slice(first < 0 ? -LEAST : Math.min(first, 24 - LEAST));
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

/** Busiest town first. */
export function byTown(payments: readonly Payment[]): Town[] {
  const towns = new Map<string, Town>();
  for (const p of payments) {
    const town = towns.get(p.city) ?? { name: p.city, payments: 0, declined: 0 };
    town.payments++;
    if (verdictOf(p.action) === 'decline') town.declined++;
    towns.set(p.city, town);
  }
  return [...towns.values()].toSorted((a, b) => b.payments - a.payments || a.name.localeCompare(b.name));
}

/** The payments in groups of the same size, oldest first, and one value for each group. Feed comes newest first. */
export function inGroups(payments: readonly Payment[], groups: number, value: (group: readonly Payment[]) => number): number[] {
  const size = Math.max(1, Math.ceil(payments.length / groups));
  const old = payments.toReversed();
  return Array.from({ length: Math.ceil(old.length / size) }, (_, i) => value(old.slice(i * size, (i + 1) * size)));
}

export const averageRisk = (payments: readonly Payment[]) => (payments.length === 0 ? 0 : payments.reduce((n, p) => n + p.riskScore, 0) / payments.length);
/** In kobo. */
export const declinedValue = (payments: readonly Payment[]) => payments.reduce((n, p) => n + (verdictOf(p.action) === 'decline' ? Number(p.amountMinor) : 0), 0);
export const wholeValue = (payments: readonly Payment[]) => payments.reduce((n, p) => n + Number(p.amountMinor), 0);
