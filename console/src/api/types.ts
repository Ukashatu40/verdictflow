import type { components } from '../generated/console-api';

type Schemas = components['schemas'];

export type Scenario = Schemas['Scenario'];
export type Payment = Schemas['FeedLine'];
export type Warning = NonNullable<Schemas['CustomerWarning']['warning']>;
export type Decision = Schemas['RiskDecision'];
export type Action = Payment['action'];
export type Channel = Payment['channel'];
export type Contribution = NonNullable<Decision['contributions']>[number];
export type TriggeredRule = NonNullable<Decision['triggeredRules']>[number];
