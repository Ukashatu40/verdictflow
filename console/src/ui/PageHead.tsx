import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './PageHead.module.css';

interface Props {
  title: ReactNode;
  children?: ReactNode;
  /** The page above this one. */
  up?: { to: string; name: string };
  action?: ReactNode;
}

export function PageHead({ title, children, up, action }: Props) {
  return (
    <div className={styles.head}>
      <div>
        {up && (
          <nav aria-label="Where you are" className={styles.up}>
            <Link to={up.to}>
              <ArrowLeft size={14} aria-hidden="true" />
              {up.name}
            </Link>
          </nav>
        )}
        <h1>{title}</h1>
        {children && <div className={styles.words}>{children}</div>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
