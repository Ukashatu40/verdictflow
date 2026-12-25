package io.verdictflow.features;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.common.v1.IpEnrichment;
import io.verdictflow.common.v1.MerchantRef;
import io.verdictflow.common.v1.Money;
import io.verdictflow.common.v1.TransactionCore;

final class Transactions {

    static final long T0 = 1_797_900_000_000L;

    private Transactions() {}

    /** A transfer or a payout at an agent, without a card number, device or address. */
    static EnrichedTransaction transfer(String id, String payer, String beneficiary, long second, double naira, Channel channel) {
        EnrichedTransaction.Builder tx = tx(id, payer, second, naira, channel, "agent-1", "NG").toBuilder();
        if (channel == Channel.CHANNEL_AGENT_POS) {
            tx.getCoreBuilder().getAgentBuilder().setAgentId("agent-1");
        } else {
            tx.getCoreBuilder().getTransferBuilder().setPayerAccountHash(payer).setBeneficiaryAccountHash(beneficiary);
        }
        return tx.build();
    }

    static EnrichedTransaction tx(String id, String card, long second, double naira, Channel channel, String merchant, String country) {
        long at = T0 + second * 1000;
        Timestamp time = Timestamp.newBuilder().setSeconds(at / 1000).build();
        return EnrichedTransaction.newBuilder()
                .setCore(TransactionCore.newBuilder().setTransactionId(id).setCardNumberHash(card).setChannel(channel).setReceivedAt(time).setTransactionTime(time)
                        .setDeviceFingerprintHash("dev-" + card)
                        .setMerchant(MerchantRef.newBuilder().setMerchantId(merchant).setCountry(country).setMcc("5411")))
                .setIp(IpEnrichment.newBuilder().setIpHash("ip-1"))
                .setBaseAmount(Money.newBuilder().setAmountMinor(Math.round(naira * 100)).setCurrency("NGN"))
                .build();
    }
}
