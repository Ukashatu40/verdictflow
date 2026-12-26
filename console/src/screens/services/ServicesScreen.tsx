import { useSearchParams } from 'react-router';
import { CALLS, SERVICES, TOPICS } from '../../generated/architecture';
import { PageHead } from '../../ui/PageHead';
import { ScrollArea } from '../../ui/ScrollArea';
import { SERVICE_WORDS } from '../../words/services';
import { useTitle } from '../useTitle';
import { BOX, cornerOf, LINES, pathOf, SIZE } from './map';
import styles from './ServicesScreen.module.css';

const FIRST = 'risk-scoring';

export function ServicesScreen() {
  useTitle('Services');
  const [search, setSearch] = useSearchParams();
  const chosen = SERVICES.find((s) => s.id === search.get('service')) ?? SERVICES.find((s) => s.id === FIRST);
  const near = new Set(LINES.flatMap((l) => (l.from === chosen?.id || l.to === chosen?.id ? [l.from, l.to] : [])));
  const choose = (id: string) => setSearch({ service: id }, { replace: true, preventScrollReset: true });

  return (
    <>
      <PageHead title="Services">
        <p>The full system, drawn from its configuration files. This is a plan of the architecture and not a health display: the demo runs the decision engines inside one program, and nothing here measures them.</p>
      </PageHead>
      <ul className={styles.key}>
        <li>
          <i data-kind="path" /> Call that a payment waits for
        </li>
        <li>
          <i data-kind="call" /> Other call
        </li>
        <li>
          <i data-kind="planned" /> Designed, not built yet
        </li>
      </ul>
      <div className={styles.columns}>
        <div className={styles.map} role="group" aria-label="Map of the services">
          <svg viewBox={`-2 -2 ${SIZE.width + 4} ${SIZE.height + 4}`} width={SIZE.width} aria-hidden="true">
            {LINES.map((l) => (
              <path key={`${l.from}>${l.to}`} d={pathOf(l.from, l.to)} data-path={l.onDecisionPath || undefined} data-near={l.from === chosen?.id || l.to === chosen?.id || undefined} />
            ))}
          </svg>
          <ul style={{ width: SIZE.width, height: SIZE.height }}>
            {SERVICES.map((s) => {
              const { x, y } = cornerOf(s.id);
              return (
                <li key={s.id} style={{ left: x, top: y, width: BOX.width, height: BOX.height }}>
                  <button type="button" aria-pressed={s.id === chosen?.id} data-planned={!s.built || undefined} data-near={near.has(s.id) || undefined} onClick={() => choose(s.id)}>
                    {s.id}
                    {!s.built && <span className="visually-hidden">, not built yet</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {chosen && <Service id={chosen.id} built={chosen.built} tier={chosen.tier} />}
      </div>
      <Messages />
    </>
  );
}

function Service({ id, built, tier }: { id: string; built: boolean; tier: number }) {
  const incoming = CALLS.filter((c) => c.to === id);
  const outgoing = CALLS.filter((c) => c.from === id);
  const calls = (title: string, list: typeof CALLS, other: 'from' | 'to') =>
    list.length > 0 && (
      <div>
        <h3>{title}</h3>
        <ul className={styles.calls}>
          {list.map((c) => (
            <li key={c.from + c.to + c.method}>
              <span>
                {c[other]}
                <small className="mono">{c.method}</small>
              </span>
              <span>{c.deadlineMs >= 1000 ? `${c.deadlineMs / 1000} s` : `${c.deadlineMs} ms`}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <section className={styles.service} aria-label={id} aria-live="polite">
      <h2>{id}</h2>
      <p>{SERVICE_WORDS[id]}</p>
      <p className={styles.state}>
        {built ? 'Built' : 'Designed, not built yet'}. {tier === 1 ? 'Payments stop without it.' : 'Payments go on without it.'}
      </p>
      {(incoming.length > 0 || outgoing.length > 0) && <p className={styles.limit}>The time is the longest that a caller waits, by design.</p>}
      <div className={styles.lists}>
        {calls('Asked by', incoming, 'from')}
        {calls('Asks', outgoing, 'to')}
      </div>
    </section>
  );
}

function Messages() {
  return (
    <section className={styles.messages} aria-labelledby="messages">
      <h2 id="messages">Messages over Kafka</h2>
      <p>What is not urgent travels as a message, so a slow reader never holds up a payment.</p>
      <ScrollArea name="Kafka topics">
        <table className={styles.topics}>
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Written by</th>
              <th scope="col">Read by</th>
            </tr>
          </thead>
          <tbody>
            {TOPICS.map((t) => (
              <tr key={t.name}>
                <th scope="row" className="mono">
                  {t.name}
                </th>
                <td>{t.from.length > 4 ? 'every service' : t.from.join(', ')}</td>
                <td>{t.to.join(', ') || 'kept for replays'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>
    </section>
  );
}
