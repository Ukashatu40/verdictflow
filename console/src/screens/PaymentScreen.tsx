import { Link, useParams } from 'react-router';
import { useDecided } from '../api/queries';
import { DecidedView } from '../ui/DecidedView';
import { Failure, Loading } from '../ui/Message';
import styles from './PaymentScreen.module.css';
import { useTitle } from './useTitle';

export function PaymentScreen() {
  const { paymentId = '' } = useParams();
  const result = useDecided(paymentId);
  useTitle('Payment');
  return (
    <article className={styles.payment}>
      <div>
        <Link to="/live">All payments</Link>
        <h1>Payment</h1>
      </div>
      {result.isError && <Failure error={result.error} onRetry={() => void result.refetch()} />}
      {result.isPending && <Loading what="the payment" />}
      {result.data && <DecidedView decided={result.data} />}
    </article>
  );
}
