import { BookOpenText, ChartNoAxesColumn, Gauge, Network, Radio, ScrollText, UserSearch, type LucideIcon } from 'lucide-react';

export interface Place {
  to: string;
  name: string;
  icon: LucideIcon;
}

/** Every screen that exists, and only those. */
export const PLACES: readonly { group: string; places: readonly Place[] }[] = [
  {
    group: 'Watch',
    places: [
      { to: '/', name: 'Overview', icon: Gauge },
      { to: '/live', name: 'Payments', icon: Radio },
    ],
  },
  { group: 'Investigate', places: [{ to: '/cases', name: 'Review queue', icon: UserSearch }] },
  {
    group: 'Detection',
    places: [
      { to: '/rules', name: 'Rules', icon: ScrollText },
      { to: '/analytics', name: 'Analytics', icon: ChartNoAxesColumn },
    ],
  },
  { group: 'Try it', places: [{ to: '/stories', name: 'Payment stories', icon: BookOpenText }] },
  { group: 'System', places: [{ to: '/services', name: 'Services', icon: Network }] },
];
