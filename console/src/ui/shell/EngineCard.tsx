import { useModels, useRules } from '../../api/queries';
import styles from './Shell.module.css';

/** What is deciding right now. Only what the server says about itself. */
export function EngineCard() {
  const rules = useRules().data;
  const model = useModels().data?.[0];
  if (!rules && !model) return null;
  return (
    <dl className={styles.engine}>
      {rules && (
        <div>
          <dt>Rules in use</dt>
          <dd>{rules.length}</dd>
        </div>
      )}
      {model && (
        <div>
          <dt>Model version</dt>
          <dd className="mono">{model.version}</dd>
        </div>
      )}
    </dl>
  );
}
