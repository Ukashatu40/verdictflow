import { Activity, BellRing, BrainCircuit, ChartNoAxesColumn, Contact, Database, DoorOpen, FileCheck2, Gavel, Inbox, LibraryBig, ScrollText, ShieldCheck, UserSearch, Waypoints, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { CALLS, SERVICES, TOPICS } from '../../generated/architecture';
import { PageHead } from '../../ui/PageHead';
import { ScrollArea } from '../../ui/ScrollArea';
import { SERVICE_WORDS } from '../../words/services';
import { useTitle } from '../useTitle';
import { BOX, BUS, cornerOf, isWrittenByAll, laneAt, LANES, LINES, pathOf, reads, SIZE, TAPS, writes } from './map';
import styles from './ServicesScreen.module.css';

const FIRST = 'risk-scoring';
const ICONS: Record<string, LucideIcon> = {
  'api-gateway': DoorOpen,
  'gateway-guard': ShieldCheck,
  'transaction-ingestion': Inbox,
  'risk-scoring': Gavel,
  'rule-engine': ScrollText,
  'anomaly-detection': BrainCircuit,
  'graph-analysis': Waypoints,
  'feature-store': Database,
  'customer-profile': Contact,
  'reference-data': LibraryBig,
  'case-management': UserSearch,
  notification: BellRing,
  analytics: ChartNoAxesColumn,
  'audit-compliance': FileCheck2,
  'detection-probe': Activity,
};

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
      <div className={styles.board}>
        <ul className={styles.key}>
          <li>
            <i data-kind="path" /> Call that a payment waits for
          </li>
          <li>
            <i data-kind="call" /> Other call
          </li>
          <li>
            <i data-kind="message" /> Message over Kafka
          </li>
          <li>
            <i data-kind="planned" /> Designed, not built yet
          </li>
        </ul>
        <div className={styles.map} role="group" aria-label="Map of the services">
          <div className={styles.drawing} style={{ width: SIZE.width, height: SIZE.height }}>
            {LANES.map((name, i) => (
              <p key={name} className={styles.lane} style={{ left: laneAt(i), width: BOX.width }}>
                {name}
              </p>
            ))}
            <div className={styles.bus} style={{ top: BUS.y, height: BUS.height }}>
              <strong>Kafka</strong>
              <span>{TOPICS.length} topics carry what is not urgent</span>
            </div>
            <svg viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} aria-hidden="true">
              {TAPS.map((t) => (
                <line key={t.id + t.kind} x1={t.x} x2={t.x} y1={t.from} y2={t.to} data-near={t.id === chosen?.id || undefined} />
              ))}
              {LINES.map((l) => (
                <path key={`${l.from}>${l.to}`} d={pathOf(l.from, l.to)} data-path={l.onDecisionPath || undefined} data-near={l.from === chosen?.id || l.to === chosen?.id || undefined} />
              ))}
            </svg>
            <ul>
              {SERVICES.map((s) => {
                const { x, y } = cornerOf(s.id);
                const Icon = ICONS[s.id] ?? Activity;
                return (
                  <li key={s.id} style={{ left: x, top: y, width: BOX.width, height: BOX.height }}>
                    <button type="button" aria-pressed={s.id === chosen?.id} data-planned={!s.built || undefined} data-near={near.has(s.id) || undefined} onClick={() => choose(s.id)}>
                      <Icon size={17} strokeWidth={1.9} aria-hidden="true" />
                      <span>{s.id}</span>
                      {!s.built && <span className="visually-hidden">, not built yet</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {chosen && <Service id={chosen.id} built={chosen.built} tier={chosen.tier} />}
      </div>
      <Messages chosen={chosen?.id} />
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
  const topics = (title: string, list: typeof TOPICS) =>
    list.length > 0 && (
      <div>
        <h3>{title}</h3>
        <ul className={styles.calls}>
          {list.map((t) => (
            <li key={t.name} className="mono">
              {t.name}
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <section className={styles.service} aria-label={id} aria-live="polite">
      <div className={styles.about}>
        <h2>{id}</h2>
        <p>{SERVICE_WORDS[id]}</p>
        <p className={styles.state}>
          {built ? 'Built' : 'Designed, not built yet'}. {tier === 1 ? 'Payments stop without it.' : 'Payments go on without it.'}
        </p>
        {(incoming.length > 0 || outgoing.length > 0) && <p className={styles.limit}>The time beside a call is the longest that the caller waits, by design.</p>}
      </div>
      {calls('Asked by', incoming, 'from')}
      {calls('Asks', outgoing, 'to')}
      <div className={styles.both}>
        {topics('Writes to Kafka', writes(id))}
        {topics('Reads from Kafka', reads(id))}
      </div>
    </section>
  );
}

function Messages({ chosen = '' }: { chosen?: string | undefined }) {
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
              <tr key={t.name} data-near={t.from.includes(chosen) || t.to.includes(chosen) || undefined}>
                <th scope="row" className="mono">
                  {t.name}
                </th>
                <td>{isWrittenByAll(t) ? 'every service' : t.from.join(', ')}</td>
                <td>{t.to.join(', ') || 'kept for replays'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>
    </section>
  );
}
