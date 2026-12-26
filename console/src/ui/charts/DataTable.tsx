import type { ReactNode } from 'react';
import styles from './DataTable.module.css';

/** The numbers behind a chart, for people who cannot see it or want them exactly. */
export function DataTable({ head, rows }: { head: readonly string[]; rows: readonly { id: string; cells: readonly ReactNode[] }[] }) {
  return (
    <details className={styles.table}>
      <summary>Show as a table</summary>
      <div>
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ id, cells: [name, ...values] }) => (
              <tr key={id}>
                <th scope="row">{name}</th>
                {values.map((v, i) => (
                  <td key={head[i + 1]}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
