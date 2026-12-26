import type { ReactNode } from 'react';
import type { Decided } from '../../api/queries';
import { VerdictScale } from '../VerdictScale';
import styles from './DecidedView.module.css';
import { GraphFound, ModelReasons, RulesFound, ToTheCustomer } from './Evidence';

/**
 * One decided payment. The verdict stands above everything. Below it the graph has the large field, because it is explored, and
 * the reasons that are read stand beside it.
 */
export function DecidedView({ decided, facts }: { decided: Decided; facts?: ReactNode }) {
  const { payment, decision, warning } = decided;
  return (
    <div className={styles.decided}>
      <VerdictScale decision={decision}>{facts}</VerdictScale>
      <div className={styles.evidence}>
        <div className={styles.canvas}>
          <GraphFound decision={decision} paymentId={payment.transactionId} />
          {warning && <ToTheCustomer warning={warning} />}
        </div>
        <div className={styles.reasons}>
          <RulesFound decision={decision} />
          <ModelReasons decision={decision} />
        </div>
      </div>
    </div>
  );
}
