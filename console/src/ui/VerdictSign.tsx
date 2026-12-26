import type { Verdict } from '../words/verdicts';

/** Each verdict has its own shape, as road signs have, so colour is never the only difference. */
const SHAPES: Record<Verdict, string> = {
  approve: 'M16 1.5a14.5 14.5 0 1 1 0 29a14.5 14.5 0 0 1 0-29z',
  'extra-check': 'M14.6 1.6a2 2 0 0 1 2.8 0l13 13a2 2 0 0 1 0 2.8l-13 13a2 2 0 0 1-2.8 0l-13-13a2 2 0 0 1 0-2.8z',
  review: 'M3 3.5h26a2 2 0 0 1 1.7 3l-13 22.2a2 2 0 0 1-3.4 0L1.3 6.5a2 2 0 0 1 1.7-3z',
  decline: 'M10.2 1.5h11.6l8.7 8.7v11.6l-8.7 8.7H10.2l-8.7-8.7V10.2z',
};

const GLYPHS: Record<Verdict, string> = {
  approve: 'M9.5 16.5l4.5 4.5 8.5-9.5',
  'extra-check': 'M12.4 13a3.7 3.7 0 1 1 5.4 3.2c-1.3.7-1.8 1.3-1.8 2.6M16 22.6v.1',
  review: 'M11 13c1.6-3 8.4-3 10 0c-1.6 3-8.4 3-10 0zM16 13v.1',
  decline: 'M9 16h14',
};

/** Decoration next to a word: the word is what a screen reader says. */
export function VerdictSign({ verdict, size = 20 }: { verdict: Verdict; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" style={{ flex: 'none' }}>
      <path d={SHAPES[verdict]} fill={`var(--${verdict})`} />
      <path d={GLYPHS[verdict]} fill="none" stroke="var(--on-verdict)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
