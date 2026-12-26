import { useParams } from 'react-router';
import { useCases, useDecided, type Decided } from '../../api/queries';
import type { CaseFile } from '../../api/types';
import { ButtonLink } from '../../ui/Button';
import { Countdown } from '../../ui/Countdown';
import { DecidedView } from '../../ui/evidence/DecidedView';
import { Failure, Loading } from '../../ui/Message';
import { PageHead } from '../../ui/PageHead';
import { Panel } from '../../ui/Panel';
import { useNow } from '../../ui/useNow';
import { analystName, FINDING_WORDS, STATUS_WORDS } from '../../words/cases';
import { fromKobo } from '../../words/money';
import { engineTime, moment } from '../../words/time';
import { channelWords, VERDICT_WORDS, verdictOf } from '../../words/verdicts';
import { useTitle } from '../useTitle';
import styles from './InvestigationScreen.module.css';

const UP = { to: '/live', name: 'Payments' };

export function InvestigationScreen() {
  const { paymentId = '' } = useParams();
  const result = useDecided(paymentId);
  useTitle(result.data ? `${fromKobo(result.data.payment.amountMinor)} to ${result.data.payment.merchantName}` : 'Payment');
  if (result.isError || !result.data) {
    return (
      <>
        <PageHead title="Payment" up={UP} />
        {result.isError ? <Failure error={result.error} onRetry={() => void result.refetch()} /> : <Loading what="the payment" />}
      </>
    );
  }
  return <Investigation decided={result.data} />;
}

function Investigation({ decided }: { decided: Decided }) {
  const { payment } = decided;
  const cases = useCases();
  const file = cases.data?.find((c) => c.paymentId === payment.transactionId);
  return (
    <>
      <PageHead title={`${fromKobo(payment.amountMinor)} to ${payment.merchantName}`} up={UP}>
        <p>
          {channelWords(payment.channel)} in {payment.city}, {decided.source === 'recorded' ? 'recorded' : 'decided'} {moment(payment.decidedAt)}
        </p>
      </PageHead>
      <DecidedView decided={decided} facts={<Facts decided={decided} file={file} />} />
      <div className={styles.after}>
        <Course decided={decided} file={file} />
        <Record decided={decided} />
      </div>
    </>
  );
}

/** Beside the verdict: what was paid, and the case if a person has to look at it. */
function Facts({ decided: { payment, decision }, file }: { decided: Decided; file: CaseFile | undefined }) {
  const rows: [name: string, value: string | undefined][] = [
    ['Amount', fromKobo(payment.amountMinor)],
    ['Paid to', payment.merchantName],
    ['Place', payment.city],
    ['Type', channelWords(payment.channel)],
    ['Kind of card', decision.cardProduct?.toLowerCase()],
    ['Decided in', decision.decisionLatencyMicros ? engineTime(decision.decisionLatencyMicros) : undefined],
  ];
  return (
    <>
      <dl className={styles.facts}>
        {rows.map(
          ([name, value]) =>
            value && (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      {file && <Case file={file} />}
    </>
  );
}

function Case({ file }: { file: CaseFile }) {
  const now = useNow();
  return (
    <section className={styles.case} aria-label="Case">
      <p>
        <strong>{STATUS_WORDS[file.status]}</strong>
        {file.status !== 'resolved' && <Countdown dueAt={file.dueAt} now={now} />}
      </p>
      <p>{file.finding ? `${FINDING_WORDS[file.finding].done}.` : file.assignee ? `${analystName(file.assignee)} is looking at it.` : 'Nobody has taken it yet.'}</p>
      <ButtonLink to={`/cases/${file.id}`}>Open the case</ButtonLink>
    </section>
  );
}

/** Only what the platform wrote down, with its own times. */
function Course({ decided: { payment, decision }, file }: { decided: Decided; file: CaseFile | undefined }) {
  const micros = decision.decisionLatencyMicros;
  const verdict = verdictOf(decision.action);
  const answered = (decision.contributions ?? []).filter((c) => c.available).length;
  const steps = [
    { what: 'Payment scored', when: micros ? `${engineTime(micros)} from start to verdict` : undefined, more: `${answered} of ${decision.contributions?.length ?? 0} engines answered` },
    { what: VERDICT_WORDS[verdict].done, when: moment(payment.decidedAt), more: undefined },
    ...(file
      ? [
          { what: 'Case opened', when: moment(file.openedAt), more: undefined },
          ...(file.assignee ? [{ what: `Taken by ${analystName(file.assignee)}`, when: undefined, more: undefined }] : []),
          file.finding && file.finding !== 'escalate' ? { what: FINDING_WORDS[file.finding].done, when: undefined, more: undefined } : { what: 'Must be decided', when: `by ${moment(file.dueAt)}`, more: undefined, open: true },
        ]
      : []),
  ];
  return (
    <Panel open title="What happened">
      <ol className={styles.course}>
        {steps.map((s) => (
          <li key={s.what} data-open={'open' in s || undefined}>
            <p>{s.what}</p>
            {s.when && <p className={styles.when}>{s.when}</p>}
            {s.more && <p className={styles.when}>{s.more}</p>}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

const STRATEGIES: Record<string, string> = { AGGREGATION_STRATEGY_BAYESIAN: 'Bayesian', AGGREGATION_STRATEGY_WEIGHTED_AVERAGE: 'Weighted average', AGGREGATION_STRATEGY_MAX: 'Highest score' };

/** What somebody needs to find or repeat this decision. */
function Record({ decided: { payment, decision } }: { decided: Decided }) {
  const rows: [name: string, value: string | undefined, reference?: boolean][] = [
    ['Reference', payment.transactionId, true],
    ['Customer', decision.cardNumberHash, true],
    ['Score limits', decision.thresholdProfileId, true],
    ['Scores combined by', STRATEGIES[decision.strategy ?? ''] ?? decision.strategy],
    ['Rule set', decision.ruleSetVersion, true],
    ['Models', decision.modelVersion, true],
  ];
  return (
    <Panel open title="Record" note="The customer is a pseudonym">
      <dl className={styles.record}>
        {rows.map(
          ([name, value, reference]) =>
            value && (
              <div key={name}>
                <dt>{name}</dt>
                <dd className={reference ? 'mono' : undefined}>{value}</dd>
              </div>
            ),
        )}
      </dl>
    </Panel>
  );
}
