import type { TriggeredRule, Severity } from '../../api/types';

const LEVELS: readonly Severity[] = ['low', 'medium', 'high', 'critical'];
export const toSeverity = (s: TriggeredRule['severity']): Severity => LEVELS.find((l) => s?.endsWith(l.toUpperCase())) ?? 'medium';
