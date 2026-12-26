import styles from './Spark.module.css';

/** The shape of a number, without a scale. The number beside it is the statement. */
export function Spark({ values, colour }: { values: readonly number[]; colour: string }) {
  if (values.length < 2) return null;
  const top = Math.max(...values, 1);
  const points = values.map((v, i) => `${((100 * i) / (values.length - 1)).toFixed(2)} ${(28 - (26 * v) / top).toFixed(2)}`);
  const last = 28 - (26 * (values.at(-1) ?? 0)) / top;
  return (
    <div className={styles.spark} style={{ color: colour }} aria-hidden="true">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none">
        <path d={`M${points.join('L')}L100 30L0 30Z`} className={styles.area} />
        <path d={`M${points.join('L')}`} className={styles.line} />
      </svg>
      <i style={{ top: `${(100 * last) / 30}%` }} />
    </div>
  );
}
