/** What each service does, in one line. services.test.ts finds a missing one. */
export const SERVICE_WORDS: Record<string, string> = {
  'api-gateway': 'The only way in. Checks who is calling and how often.',
  'gateway-guard': 'Answers the gateway: is this caller allowed, is this request sound?',
  'transaction-ingestion': 'Takes each payment, stores it first, then asks for a verdict.',
  'risk-scoring': 'Asks the three engines and turns their answers into one decision.',
  'rule-engine': 'Compares the payment with the written rules.',
  'anomaly-detection': 'Runs the machine learning models.',
  'graph-analysis': 'Looks for shared devices, addresses and accounts.',
  'feature-store': 'Remembers what each card did recently.',
  'customer-profile': 'Knows how a customer usually pays.',
  'reference-data': 'Holds lists, limits and exchange rates.',
  'case-management': 'Runs the review queue and its deadlines.',
  notification: 'Tells customers and analysts.',
  analytics: 'Counts everything for the dashboards.',
  'audit-compliance': 'Keeps an unchangeable record of every decision.',
  'detection-probe': 'Sends test payments around the clock and raises an alarm when a fraud gets through.',
};
