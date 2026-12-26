import type { Channel } from '../../api/types';
import { channelWords, VERDICT_WORDS, VERDICTS } from '../../words/verdicts';
import { VERDICT_ICONS } from '../Badge';
import { ChannelIcon } from '../ChannelIcon';
import type { Series } from './Lines';

export const VERDICT_SERIES: readonly Series[] = VERDICTS.map((v) => {
  const Icon = VERDICT_ICONS[v];
  return { id: v, name: VERDICT_WORDS[v].done, colour: `var(--${v})`, icon: <Icon size={13} strokeWidth={2.5} aria-hidden="true" /> };
});

/** The colour belongs to the type and not to its rank, so it stays when another type overtakes it. */
const COLOURS: Partial<Record<Channel, string>> = {
  CHANNEL_ECOMMERCE: 'var(--type-1)',
  CHANNEL_BANK_TRANSFER: 'var(--type-2)',
  CHANNEL_USSD: 'var(--type-3)',
  CHANNEL_AGENT_POS: 'var(--type-4)',
};

export const channelSeries = (channel: Channel): Series => ({ id: channel, name: channelWords(channel), colour: COLOURS[channel] ?? 'var(--wire-strong)', icon: <ChannelIcon channel={channel} size={14} /> });
