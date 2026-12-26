import { useId, type ReactNode } from 'react';
import styles from './Choice.module.css';

interface Props<T extends string> {
  legend: string;
  options: readonly { id: T; name: string; icon?: ReactNode; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}

/** One of a few options, all visible. Radio buttons underneath, so arrow keys work. */
export function Choice<T extends string>({ legend, options, value, onChange }: Props<T>) {
  const name = useId();
  return (
    <fieldset className={styles.choice}>
      <legend className="visually-hidden">{legend}</legend>
      {options.map((o) => (
        <label key={o.id} className={styles.option}>
          <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} />
          {o.icon}
          <span>{o.name}</span>
          {o.count !== undefined && <span className={styles.count}>{o.count}</span>}
        </label>
      ))}
    </fieldset>
  );
}
