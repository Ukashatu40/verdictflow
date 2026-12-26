import { clock } from '../../words/time';
import type { Verdict } from '../../words/verdicts';
import { Lines } from './Lines';
import { BEATS } from './Pulse';
import { VERDICT_SERIES } from './series';

export interface Mix {
  id: string;
  time: string;
  /** In percent. */
  shares: Record<Verdict, number>;
}

/** How the verdicts move against each other: each point is the share among the last payments up to it, where the newest count most. */
export function Trend({ points, live }: { points: readonly Mix[]; live: boolean }) {
  return (
    <Lines
      series={VERDICT_SERIES}
      points={points.map((p) => ({ id: p.id, name: `Up to ${clock(p.time)}`, values: p.shares }))}
      unit="%"
      ends
      live={live}
      caption={
        <>
          <span>{clock(points[0]?.time ?? '')}</span>
          <span>Share of the last {WINDOW} payments, the newest count most</span>
          <span>{clock(points.at(-1)?.time ?? '')}</span>
        </>
      }
    />
  );
}

/** Large enough that one payment is a step and not a jump, small enough that an attack shows. */
export const WINDOW = 30;
export const POINTS = BEATS;
