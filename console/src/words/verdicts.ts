import type { Action, Channel } from '../api/types';

export type Verdict = 'approve' | 'extra-check' | 'review' | 'decline';

/** From mild to strict. */
export const VERDICTS: readonly Verdict[] = ['approve', 'extra-check', 'review', 'decline'];

interface Words {
  /** On a road sign, for a range of scores. */
  sign: string;
  /** What happened to one payment. */
  done: string;
  meaning: string;
}

export const VERDICT_WORDS: Record<Verdict, Words> = {
  approve: { sign: 'Approve', done: 'Approved', meaning: 'The money moves at once. The customer notices nothing.' },
  'extra-check': { sign: 'Extra check', done: 'Extra check', meaning: 'The customer must prove who they are before the money moves.' },
  review: { sign: 'Review', done: 'Sent to review', meaning: 'The payment waits until a person has looked at it.' },
  decline: { sign: 'Decline', done: 'Declined', meaning: 'The money does not leave the account.' },
};

export function verdictOf(action: Action | undefined): Verdict {
  switch (action) {
    case 'DECISION_ACTION_AUTO_APPROVE':
      return 'approve';
    case 'DECISION_ACTION_STEP_UP_AUTH':
      return 'extra-check';
    case 'DECISION_ACTION_AUTO_DECLINE':
      return 'decline';
    default: // an answer this console does not know is a case for a person
      return 'review';
  }
}

export const CHANNEL_WORDS: Partial<Record<Channel, string>> = {
  CHANNEL_ECOMMERCE: 'Online card payment',
  CHANNEL_POS: 'Card payment in a shop',
  CHANNEL_ATM: 'Cash machine',
  CHANNEL_BANK_TRANSFER: 'Bank transfer',
  CHANNEL_USSD: 'USSD transfer',
  CHANNEL_AGENT_POS: 'Cash from a POS agent',
};

export const channelWords = (channel: Channel | undefined) => (channel && CHANNEL_WORDS[channel]) ?? 'Payment';

/** RULE_TRF-001 is a rule, ML_SCORE_RAISED the models, GRAPH_GT-04 a pattern in the graph. */
export function reasonWords(codes: readonly string[]): string {
  const rules = codes.filter((c) => c.startsWith('RULE_')).map((c) => c.slice('RULE_'.length));
  const parts = [
    rules.length > 0 && `${rules.length === 1 ? 'Rule' : 'Rules'} ${rules.join(', ')}`,
    codes.some((c) => c.startsWith('ML_')) && 'models',
    codes.some((c) => c.startsWith('GRAPH_')) && 'graph',
  ].filter((part) => part !== false);
  return parts.length > 0 ? parts.join(' + ') : 'Nothing unusual';
}
