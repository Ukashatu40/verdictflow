import { CreditCard, Globe, House, Landmark, Smartphone, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { GraphNode, Neighbourhood } from '../../api/types';
import { FIELD, heightFor, layout } from './layout';
import styles from './NeighbourhoodMap.module.css';

const TYPES: Record<GraphNode['type'], { name: string; icon: LucideIcon }> = {
  Card: { name: 'Card', icon: CreditCard },
  Account: { name: 'Account', icon: Landmark },
  Device: { name: 'Device', icon: Smartphone },
  IPAddress: { name: 'Internet address', icon: Globe },
  PhysicalAddress: { name: 'Delivery address', icon: House },
};
const LABELS: Record<GraphNode['label'], string> = { NONE: 'No finding', CONFIRMED: 'Confirmed fraud', COMPROMISED: 'Card of a victim' };
const LINKS: Record<string, string> = { SHARED_DEVICE: 'used the device', USED_IP: 'came from the address', LINKED_ACCOUNT: 'belongs to the account', SAME_BENEFICIARY: 'sent money to', SHARED_ADDRESS: 'had goods sent to' };

/** Ids are pseudonyms. Their end is enough to tell two of them apart. */
const short = (id: string) => id.slice(-6);
const nameOf = (n: GraphNode) => `${TYPES[n.type].name} ${short(n.id)}`;

export function NeighbourhoodMap({ graph }: { graph: Neighbourhood }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const places = layout(graph);
  const height = heightFor(graph.nodes.length);
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const near = new Set(graph.edges.flatMap((e) => (e.from === chosen || e.to === chosen ? [e.from, e.to] : [])));
  const node = chosen === null ? undefined : byId.get(chosen);
  const links = graph.edges.filter((e) => e.from === chosen || e.to === chosen);

  return (
    <div className={styles.map}>
      <svg viewBox={`0 ${(FIELD.height - height) / 2} ${FIELD.width} ${height}`} className={styles.drawing} role="group" aria-label="What this payment shares with others" data-chosen={chosen !== null || undefined}>
        {graph.edges.map((e) => {
          const a = places.get(e.from);
          const b = places.get(e.to);
          return a && b && <line key={`${e.from}|${e.to}|${e.relationship}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} data-near={e.from === chosen || e.to === chosen || undefined} data-own={(byId.get(e.from)?.thisPayment && byId.get(e.to)?.thisPayment) || undefined} />;
        })}
        {graph.nodes.map((n) => {
          const at = places.get(n.id);
          const { icon: Icon } = TYPES[n.type];
          const choose = () => setChosen(n.id === chosen ? null : n.id);
          return (
            at && (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-pressed={n.id === chosen}
                aria-label={`${nameOf(n)}${n.thisPayment ? ', part of this payment' : ''}${n.label === 'NONE' ? '' : `, ${LABELS[n.label]}`}`}
                className={styles.node}
                transform={`translate(${at.x} ${at.y})`}
                data-own={n.thisPayment || undefined}
                data-label={n.label}
                data-near={near.has(n.id) || n.id === chosen || undefined}
                onClick={choose}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  choose();
                }}
              >
                <g className={styles.body}>
                {n.label !== 'NONE' && <circle r={24} className={styles.alarm} />}
                <circle r={18} className={styles.disc} />
                <Icon x={-9} y={-9} width={18} height={18} strokeWidth={1.9} aria-hidden="true" />
                {n.thisPayment && (
                  <text y={33} aria-hidden="true">
                    {TYPES[n.type].name}
                  </text>
                )}
                </g>
              </g>
            )
          );
        })}
      </svg>
      <div className={styles.side} aria-live="polite">
        {node ? (
          <>
            <h3>{nameOf(node)}</h3>
            <p>
              {node.thisPayment ? 'Part of this payment. ' : ''}
              {LABELS[node.label]}.
            </p>
            <ul>
              {links.slice(0, 6).map((e) => {
                const from = byId.get(e.from);
                const to = byId.get(e.to);
                return (
                  from &&
                  to && (
                    <li key={`${e.from}|${e.to}|${e.relationship}`}>
                      {nameOf(from)} {LINKS[e.relationship] ?? e.relationship} {short(to.id)}
                    </li>
                  )
                );
              })}
              {links.length > 6 && <li>and {links.length - 6} more links</li>}
            </ul>
          </>
        ) : (
          <>
            <p>
              {graph.nodes.length} things, {graph.edges.length} links. Choose one to see its links.
            </p>
            <ul className={styles.key}>
              <li>
                <i data-own="" /> Part of this payment
              </li>
              <li>
                <i /> Seen in other payments
              </li>
              <li>
                <i data-label="" /> Confirmed fraud or victim
              </li>
            </ul>
          </>
        )}
        {graph.hidden > 0 && <p>{graph.hidden} more are left out to keep the picture readable.</p>}
      </div>
    </div>
  );
}
