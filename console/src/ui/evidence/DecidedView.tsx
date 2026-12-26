import type { Decided } from '../../api/queries';
import { VerdictScale } from '../VerdictScale';
import styles from './DecidedView.module.css';
import { GraphFound, ModelReasons, RulesFound, ToTheCustomer } from './Evidence';

/** One decided payment: the verdict, then the reasons of each engine, then what the customer is told. */
export function DecidedView({ decided }: { decided: Decided }) {
  const { payment, decision, warning } = decided;
  return (
    <div className={styles.decided}>
      <VerdictScale decision={decision} />
      <div className={styles.engines}>
        <RulesFound decision={decision} />
        <ModelReasons decision={decision} />
      </div>
      <GraphFound decision={decision} paymentId={payment.transactionId} />
      {warning && <ToTheCustomer warning={warning} />}
    </div>
  );
}
