import type { CaseStatus, Finding } from '../api/types';

export const STATUS_WORDS: Record<CaseStatus, string> = { open: 'Waiting', assigned: 'In review', escalated: 'With a specialist', resolved: 'Decided' };

/** The demo has no accounts: everybody on the internet acts as one of these three (ReviewCases.ANALYSTS). */
export const ANALYSTS = [
  { id: 'analyst-1', name: 'Analyst 1' },
  { id: 'analyst-2', name: 'Analyst 2' },
  { id: 'analyst-3', name: 'Analyst 3' },
] as const;
export const analystName = (id: string | null) => ANALYSTS.find((a) => a.id === id)?.name ?? 'Nobody';

interface FindingWords {
  /** On the button. */
  act: string;
  /** After it happened. */
  done: string;
  /** What it does, before it is confirmed. */
  effect: string;
  reasons: readonly string[];
}

export const FINDING_WORDS: Record<Finding, FindingWords> = {
  fraud: { act: 'Confirm fraud', done: 'Fraud confirmed', effect: 'The card and everything it used are marked in the fraud graph. Later payments that touch them score higher. This cannot be undone.', reasons: ['CUSTOMER_DENIED_PAYMENT', 'KNOWN_FRAUD_PATTERN'] },
  honest: { act: 'Mark as honest', done: 'Honest payment', effect: 'The case closes, and the rules that fired are counted as a false alarm. This cannot be undone.', reasons: ['CUSTOMER_CONFIRMED_PAYMENT', 'USUAL_BEHAVIOUR'] },
  escalate: { act: 'Escalate', done: 'Sent to a specialist', effect: 'The case stays open and moves to a specialist, who can still decide it.', reasons: ['NEEDS_SPECIALIST'] },
};

/** ReviewCases.REASONS */
export const REASON_WORDS: Record<string, string> = {
  CUSTOMER_DENIED_PAYMENT: 'The customer says it was not them',
  KNOWN_FRAUD_PATTERN: 'It matches a known fraud pattern',
  CUSTOMER_CONFIRMED_PAYMENT: 'The customer confirms the payment',
  USUAL_BEHAVIOUR: 'It fits how the customer usually pays',
  NEEDS_SPECIALIST: 'It needs a specialist',
};
