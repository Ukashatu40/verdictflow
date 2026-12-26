import { Link } from 'react-router';
import { useState } from 'react';
import { useAccess } from '../../api/ApiProvider';
import { useChangeCase, useDecided } from '../../api/queries';
import type { CaseFile, Finding } from '../../api/types';
import { Level } from '../../ui/Badge';
import { Button, ButtonLink } from '../../ui/Button';
import { Countdown } from '../../ui/Countdown';
import { Dialog } from '../../ui/Dialog';
import { ModelReasons, RulesFound } from '../../ui/evidence/Evidence';
import { Failure, Loading } from '../../ui/Message';
import { Panel } from '../../ui/Panel';
import { VerdictScale } from '../../ui/VerdictScale';
import { ANALYSTS, analystName, FINDING_WORDS, REASON_WORDS, STATUS_WORDS } from '../../words/cases';
import { fromKobo } from '../../words/money';
import { moment } from '../../words/time';
import styles from './CaseView.module.css';

export function CaseView({ file, now }: { file: CaseFile; now: number }) {
  const decided = useDecided(file.paymentId);
  return (
    <article className={styles.case}>
      <div className={styles.head}>
        <Link to="/cases" className={styles.back}>
          Back to the queue
        </Link>
        <h2>
          {fromKobo(file.amountMinor)} to {file.merchant}
        </h2>
        <dl>
          <div>
            <dt>State</dt>
            <dd>{file.finding && file.status === 'resolved' ? FINDING_WORDS[file.finding].done : STATUS_WORDS[file.status]}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>
              <Level level={file.priority} />
            </dd>
          </div>
          <div>
            <dt>Analyst</dt>
            <dd>{analystName(file.assignee)}</dd>
          </div>
          {file.cardMasked && (
            <div>
              <dt>Card</dt>
              <dd className="mono">{file.cardMasked}</dd>
            </div>
          )}
          <div>
            <dt>Opened</dt>
            <dd>{moment(file.openedAt)}</dd>
          </div>
          {file.status !== 'resolved' && (
            <div>
              <dt>Time limit</dt>
              <dd>
                <Countdown dueAt={file.dueAt} now={now} />
              </dd>
            </div>
          )}
        </dl>
      </div>

      <Actions file={file} />
      {file.deadlines.length > 0 && <Deadlines file={file} now={now} />}

      {decided.isError && <Failure error={decided.error} onRetry={() => void decided.refetch()} />}
      {decided.isPending && <Loading what="the evidence" />}
      {decided.data && (
        <>
          <VerdictScale decision={decided.data.decision} compact />
          <div className={styles.evidence}>
            <RulesFound decision={decided.data.decision} />
            <ModelReasons decision={decided.data.decision} />
          </div>
          <p>
            <ButtonLink look="quiet" to={`/payments/${file.paymentId}`}>
              Full investigation, with the fraud graph
            </ButtonLink>
          </p>
        </>
      )}
    </article>
  );
}

const focusOn = (element: HTMLElement | null) => element?.focus();

function Actions({ file }: { file: CaseFile }) {
  const { api } = useAccess();
  const change = useChangeCase();
  const [asked, setAsked] = useState<Finding | null>(null);
  if (file.status === 'resolved') {
    // The buttons are gone, so the focus goes to what they did.
    return change.isSuccess && file.finding ? (
      <p ref={focusOn} tabIndex={-1} role="status" className={styles.actions}>
        Saved. This case is decided: {FINDING_WORDS[file.finding].done.toLowerCase()}.
      </p>
    ) : null;
  }
  const canAct = api.kind === 'live';

  return (
    <section className={styles.actions} aria-label="Decide">
      {!canAct && <p className={styles.hint}>This is a recorded case. You can act as soon as the server is awake.</p>}
      <div className={styles.row}>
        <label>
          <span>{file.assignee ? 'Analyst' : 'Who takes it?'}</span>
          <select value={file.assignee ?? ''} disabled={!canAct || change.isPending} onChange={(e) => change.mutate({ file, analyst: e.target.value })}>
            <option value="" disabled>
              Choose an analyst
            </option>
            {ANALYSTS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.findings}>
          {(['fraud', 'honest', 'escalate'] as const).map((f) => (
            <Button key={f} look={f === 'fraud' ? 'danger' : 'quiet'} disabled={!canAct || !file.assignee || change.isPending || (f === 'escalate' && file.status === 'escalated')} onClick={() => setAsked(f)}>
              {FINDING_WORDS[f].act}
            </Button>
          ))}
        </div>
      </div>
      {canAct && !file.assignee && <p className={styles.hint}>A case can be decided once somebody has taken it.</p>}
      <p role="status" className={styles.hint}>
        {change.isPending ? 'Saving…' : change.isSuccess ? `Saved. ${file.finding === 'escalate' ? 'A specialist has it now.' : `${analystName(file.assignee)} has it.`}` : ''}
      </p>
      {change.isError && <Failure error={change.error} />}
      {asked && (
        <Confirm
          finding={asked}
          onClose={() => setAsked(null)}
          onConfirm={(reason) => {
            setAsked(null);
            change.mutate({ file, finding: asked, reason });
          }}
        />
      )}
    </section>
  );
}

function Confirm({ finding, onClose, onConfirm }: { finding: Finding; onClose: () => void; onConfirm: (reason: string) => void }) {
  const words = FINDING_WORDS[finding];
  const [reason, setReason] = useState(words.reasons.length === 1 ? words.reasons[0] : undefined);
  return (
    <Dialog title={`${words.act}?`} onClose={onClose}>
      <p className={styles.effect}>{words.effect}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (reason) onConfirm(reason);
        }}
      >
        <fieldset className={styles.reasons}>
          <legend>Why?</legend>
          {words.reasons.map((r) => (
            <label key={r}>
              <input type="radio" name="reason" value={r} required checked={r === reason} onChange={() => setReason(r)} />
              {REASON_WORDS[r]}
            </label>
          ))}
        </fieldset>
        <div className={styles.buttons}>
          <Button look="quiet" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" look={finding === 'fraud' ? 'danger' : 'main'}>
            {words.act}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Deadlines({ file, now }: { file: CaseFile; now: number }) {
  return (
    <Panel title="Deadlines for a tricked customer" note="From a draft of the Central Bank of Nigeria, November 2025. It is not law.">
      <ul className={styles.deadlines}>
        {file.deadlines.map((d) => (
          <li key={d.id}>
            <span>
              {d.what}
              <small>{d.source}</small>
            </span>
            <Countdown dueAt={d.dueAt} now={now} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
