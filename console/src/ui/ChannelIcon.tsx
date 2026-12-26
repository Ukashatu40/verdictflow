import { Globe, Hash, HandCoins, Landmark, Store, WalletCards, type LucideIcon } from 'lucide-react';
import type { Channel } from '../api/types';

const ICONS: Partial<Record<Channel, LucideIcon>> = {
  CHANNEL_ECOMMERCE: Globe,
  CHANNEL_POS: Store,
  CHANNEL_ATM: WalletCards,
  CHANNEL_BANK_TRANSFER: Landmark,
  CHANNEL_USSD: Hash,
  CHANNEL_AGENT_POS: HandCoins,
};

/** How the money moves. The words stand beside it, or in the payment itself. */
export function ChannelIcon({ channel, size = 17 }: { channel: Channel | undefined; size?: number }) {
  const Icon = (channel && ICONS[channel]) ?? Globe;
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true" />;
}
