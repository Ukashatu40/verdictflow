package io.verdictflow.ingestion.application;

import io.verdictflow.card.CardNumber;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.ingestion.application.Refused.Reason;
import io.verdictflow.services.v1.SubmitTransactionRequest;
import io.verdictflow.services.v1.SubmitTransactionRequest.CardCase;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;

/**
 * What the service accepts. The gateway checks the same request against the OpenAPI document. It is checked here again,
 * because the gateway is another system with another configuration.
 */
public final class Validator {

    private static final Duration CLOCK_DIFFERENCE = Duration.ofMinutes(5);
    private static final long MAX_AMOUNT_MINOR = 100_000_000_000L; // 1 billion units, against overflow in sums
    private static final String COUNTRY = "[A-Z]{2}";
    private static final Set<Channel> ACCOUNT_CHANNELS = Set.of(Channel.CHANNEL_BANK_TRANSFER, Channel.CHANNEL_USSD);
    private static final String ACCOUNT_TOKEN = "(?=.*[A-Za-z])[A-Za-z0-9._-]{16,64}";

    private final Set<String> marketsOfCell;

    public Validator(Set<String> marketsOfCell) {
        this.marketsOfCell = Set.copyOf(marketsOfCell);
    }

    /** Returns the card, the only value that needs to be parsed. Empty for a transfer, which names the paying account. */
    public Optional<CardNumber> check(SubmitTransactionRequest r, Client client, Instant now) {
        allowed(client.may(Client.SUBMIT), "the scope " + Client.SUBMIT + " is missing");
        allowed(r.getCardCase() != CardCase.PAN || client.may(Client.SEND_CARD_NUMBERS), "this client may only send network tokens");
        valid(r.getMarket().matches(COUNTRY), "market");
        allowed(client.markets().contains(r.getMarket()), "this client is not registered for the market");
        allowed(marketsOfCell.contains(r.getMarket()), "the market is handled in another region"); // data stays in its jurisdiction
        valid(r.getChannelReference().matches("[A-Za-z0-9._:-]{1,64}"), "channel_reference");
        valid(r.getAmount().getAmountMinor() > 0 && r.getAmount().getAmountMinor() <= MAX_AMOUNT_MINOR && r.getAmount().getCurrency().matches("[A-Z]{3}"), "amount");
        valid(r.getChannel() != Channel.CHANNEL_UNSPECIFIED && r.getChannel() != Channel.UNRECOGNIZED, "channel");
        valid(short64(r.getMerchant().getMerchantId()) && !r.getMerchant().getMerchantId().isBlank() && r.getMerchant().getName().length() <= 128 && r.getMerchant().getMcc().matches("[0-9]{4}")
                && r.getMerchant().getCountry().matches(COUNTRY) && short64(r.getMerchant().getCity()) && short64(r.getMerchant().getTerminalId()), "merchant");
        valid(r.hasTransactionTime() && Instant.ofEpochSecond(r.getTransactionTime().getSeconds()).isBefore(now.plus(CLOCK_DIFFERENCE)), "transaction_time");
        valid(r.getDeviceFingerprintId().length() <= 256, "device_fingerprint_id");
        valid(r.getIpAddress().length() <= 45, "ip_address");
        valid(r.getPaymentAccountReference().matches("|[A-Z0-9]{29}"), "payment_account_reference");
        valid(!r.hasUpi() || (r.getUpi().getPayerVpa().length() <= 255 && r.getUpi().getPayeeVpa().length() <= 255), "upi");
        var a = r.getShippingAddress();
        valid(!r.hasShippingAddress() || (a.getCountry().matches(COUNTRY) && a.getLine1().length() <= 200 && a.getLine2().length() <= 200 && short64(a.getCity()) && short64(a.getState()) && short64(a.getPostalCode())), "shipping_address");
        transfer(r);
        agent(r);
        if (r.getCardCase() == CardCase.CARD_NOT_SET && ACCOUNT_CHANNELS.contains(r.getChannel())) {
            return Optional.empty();
        }
        try {
            return Optional.of(CardNumber.of(r.getCardCase() == CardCase.PAN ? r.getPan() : r.getNetworkToken()));
        } catch (IllegalArgumentException e) {
            throw new Refused(Reason.INVALID, "card is missing or not valid");
        }
    }

    /** A token is long and has letters. Ten digits are an account number, which must not reach this platform. */
    private static void transfer(SubmitTransactionRequest r) {
        valid(r.hasTransfer() == ACCOUNT_CHANNELS.contains(r.getChannel()), "transfer");
        if (r.hasTransfer()) {
            var t = r.getTransfer();
            valid(t.getPayerAccountToken().matches(ACCOUNT_TOKEN), "transfer.payer_account_token");
            valid(t.getBeneficiaryAccountToken().matches(ACCOUNT_TOKEN) && !t.getBeneficiaryAccountToken().equals(t.getPayerAccountToken()), "transfer.beneficiary_account_token");
            valid(t.getBeneficiaryBank().matches("[A-Za-z0-9-]{1,32}"), "transfer.beneficiary_bank");
        }
    }

    private static void agent(SubmitTransactionRequest r) {
        valid(r.hasAgent() == (r.getChannel() == Channel.CHANNEL_AGENT_POS), "agent");
        if (r.hasAgent()) {
            var a = r.getAgent();
            valid(!a.getAgentId().isBlank() && short64(a.getAgentId()), "agent.agent_id");
            valid(a.hasTerminalLatitude() == a.hasTerminalLongitude() && Math.abs(a.getTerminalLatitude()) <= 90 && Math.abs(a.getTerminalLongitude()) <= 180, "agent.terminal position");
        }
    }

    private static boolean short64(String s) {
        return s.length() <= 64;
    }

    private static void valid(boolean ok, String field) {
        if (!ok) {
            throw new Refused(Reason.INVALID, field + " is missing or not valid");
        }
    }

    private static void allowed(boolean ok, String message) {
        if (!ok) {
            throw new Refused(Reason.NOT_ALLOWED, message);
        }
    }
}
