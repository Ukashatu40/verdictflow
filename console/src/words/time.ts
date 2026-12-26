const CLOCK = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const MOMENT = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const clock = (iso: string) => CLOCK.format(new Date(iso));
export const moment = (iso: string) => MOMENT.format(new Date(iso));

/** "3 min", "2 h 5 min", "4 days": the two largest parts, never seconds. */
export function span(ms: number): string {
  const minutes = Math.floor(Math.abs(ms) / 60_000);
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${Math.floor(hours / 24)} days`;
}

export const ago = (iso: string, now: number) => (now - Date.parse(iso) < 60_000 ? 'just now' : `${span(now - Date.parse(iso))} ago`);

/** Microseconds as the engine measured them. */
export const engineTime = (micros: number) => (micros < 1000 ? `${micros} µs` : `${(micros / 1000).toFixed(1)} ms`);
