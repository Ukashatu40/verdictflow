package io.verdictflow.console.adapter.out.graph;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.console.application.GraphExplorer;
import io.verdictflow.graph.GraphPolicy;
import io.verdictflow.graph.GraphReader;
import io.verdictflow.graph.Neighbour;
import io.verdictflow.graph.Neighbour.Label;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * The fraud graph in memory, for one process and a few thousand payments. Answers the questions of the decision path like
 * configs/graph/queries/lookup.cypher. Of the patterns it knows the money mule (GT-03) and the device farm (GT-04); it has no communities.
 */
public final class InMemoryGraph implements GraphReader, GraphExplorer {

    private static final int DRAWN = 24;

    private record Entity(String type, String ref) {

        String id() {
            return type + ":" + ref;
        }
    }

    private record Transfers(Instant first, Instant last) {

        Transfers and(Transfers o) {
            return new Transfers(first.isBefore(o.first) ? first : o.first, last.isAfter(o.last) ? last : o.last);
        }
    }

    private record Place(Entity entity, String relationship) {}

    private final GraphPolicy policy;
    /** For each device or address: the cards that used it, and since when. */
    private final Map<Entity, Map<String, Instant>> cards = new HashMap<>();
    /** Who paid whom: beneficiary to payer to the time of the first and of the last transfer. */
    private final Map<String, Map<String, Transfers>> payers = new HashMap<>();
    private final Map<String, Map<String, Transfers>> payees = new HashMap<>();
    private final Map<Entity, Label> labels = new HashMap<>();
    private Instant newest;

    public InMemoryGraph(GraphPolicy policy) {
        this.policy = policy;
    }

    public synchronized void record(EnrichedTransaction tx) {
        Instant at = at(tx);
        for (Place p : places(tx)) {
            cards.computeIfAbsent(p.entity, n -> new HashMap<>()).merge(tx.getCore().getCardNumberHash(), at, (a, b) -> a.isBefore(b) ? a : b);
        }
        if (tx.getCore().hasTransfer()) {
            String payer = tx.getCore().getTransfer().getPayerAccountHash();
            String payee = tx.getCore().getTransfer().getBeneficiaryAccountHash();
            payers.computeIfAbsent(payee, k -> new HashMap<>()).merge(payer, new Transfers(at, at), Transfers::and);
            payees.computeIfAbsent(payer, k -> new HashMap<>()).merge(payee, new Transfers(at, at), Transfers::and);
        }
        newest = newest == null || at.isAfter(newest) ? at : newest;
    }

    /** As FraudLabels of graph-analysis: the card belongs to the victim, and a device that was new to it to the fraudster. */
    public synchronized void confirmFraud(EnrichedTransaction tx) {
        labels.put(card(tx.getCore().getCardNumberHash()), Label.COMPROMISED);
        if (tx.getDevice().getIsNewDevice() && !tx.getCore().getDeviceFingerprintHash().isEmpty()) {
            labels.put(new Entity("Device", tx.getCore().getDeviceFingerprintHash()), Label.CONFIRMED);
        }
        if (tx.getBeneficiary().getIsNew()) { // an old friend's account is not the thief's
            labels.put(account(tx.getCore().getTransfer().getBeneficiaryAccountHash()), Label.CONFIRMED);
        }
    }

    public synchronized void clear() {
        cards.clear();
        payers.clear();
        payees.clear();
        labels.clear();
        newest = null;
    }

    @Override
    public synchronized List<Neighbour> neighbours(EnrichedTransaction tx) {
        String card = tx.getCore().getCardNumberHash();
        Instant growth = at(tx).minus(Duration.ofDays(policy.lookup().growthDays()));
        List<Neighbour> result = new ArrayList<>();
        result.add(new Neighbour("Card", card, Neighbour.SELF, true, false, label(card(card)), 0, 0, 0, 0, "", 0, 0));
        for (Place p : places(tx)) {
            Map<String, Instant> users = cards.getOrDefault(p.entity, Map.of());
            boolean isPublic = users.size() > policy.lookup().publicAbove().getOrDefault(p.entity.type, 0);
            List<Map.Entry<String, Instant>> others = isPublic ? List.of() : users.entrySet().stream().filter(e -> !e.getKey().equals(card)).toList();
            result.add(new Neighbour(p.entity.type, p.entity.ref, p.relationship, true, isPublic, label(p.entity), others.size(), labelled(others, Label.CONFIRMED), labelled(others, Label.COMPROMISED),
                    (int) others.stream().filter(e -> !e.getValue().isBefore(growth)).count(), "", 0, 0));
        }
        if (tx.getCore().hasTransfer()) {
            result.add(beneficiary(tx.getCore().getTransfer().getPayerAccountHash(), tx.getCore().getTransfer().getBeneficiaryAccountHash(), growth));
        }
        return result;
    }

    private Neighbour beneficiary(String payer, String payee, Instant growth) {
        Map<String, Transfers> all = payers.getOrDefault(payee, Map.of());
        boolean isPublic = all.size() > policy.lookup().publicAbove().getOrDefault("Account", 0);
        List<Map.Entry<String, Transfers>> others = isPublic ? List.of() : all.entrySet().stream().filter(e -> !e.getKey().equals(payer)).toList();
        return new Neighbour("Account", payee, "SAME_BENEFICIARY", true, isPublic, label(account(payee)), others.size(), accountsWith(others, Label.CONFIRMED), accountsWith(others, Label.COMPROMISED),
                (int) others.stream().filter(e -> !e.getValue().first.isBefore(growth)).count(), "", 0, 0);
    }

    private int accountsWith(List<Map.Entry<String, Transfers>> others, Label label) {
        return (int) others.stream().filter(e -> label(account(e.getKey())) == label).count();
    }

    @Override
    public synchronized List<Match> templates(EnrichedTransaction tx) {
        List<Match> found = new ArrayList<>();
        mule(tx).ifPresent(found::add);
        GraphPolicy.Template farm = policy.template("GT-04");
        Instant since = at(tx).minus(Duration.ofDays(policy.lookup().growthDays()));
        long used = cards.getOrDefault(new Entity("Device", tx.getCore().getDeviceFingerprintHash()), Map.of()).values().stream().filter(t -> !t.isBefore(since)).count();
        if (used >= farm.size()) {
            found.add(new Match(farm.id(), (int) used));
        }
        return found;
    }

    /** As configs/graph/templates/mule-account.cypher: many new payers within a day, and the money goes on. */
    private Optional<Match> mule(EnrichedTransaction tx) {
        GraphPolicy.Template mule = policy.template("GT-03");
        Instant since = at(tx).minus(Duration.ofDays(1));
        String payer = tx.getCore().getTransfer().getPayerAccountHash();
        return Stream.of(payer, tx.getCore().getTransfer().getBeneficiaryAccountHash()).filter(a -> !a.isEmpty()).map(a -> {
            long in = payers.getOrDefault(a, Map.of()).values().stream().filter(t -> !t.first.isBefore(since)).count();
            boolean on = a.equals(payer) || payees.getOrDefault(a, Map.of()).values().stream().anyMatch(t -> !t.last.isBefore(since));
            return on ? (int) in : 0;
        }).filter(in -> in >= mule.size()).findFirst().map(in -> new Match(mule.id(), in));
    }

    @Override
    public synchronized Optional<Instant> asOf() {
        return Optional.ofNullable(newest);
    }

    @Override
    public synchronized Picture around(EnrichedTransaction tx) {
        Entity self = card(tx.getCore().getCardNumberHash());
        Map<Entity, Node> nodes = new HashMap<>();
        List<Edge> edges = new ArrayList<>();
        int hidden = 0;
        nodes.put(self, node(self, true));
        for (Place p : places(tx)) {
            nodes.put(p.entity, node(p.entity, true));
            edges.add(new Edge(self.id(), p.entity.id(), p.relationship));
            List<Entity> others = cards.getOrDefault(p.entity, Map.of()).keySet().stream().map(InMemoryGraph::card).filter(c -> !c.equals(self)).sorted((a, b) -> a.ref.compareTo(b.ref)).toList();
            hidden += Math.max(0, others.size() - DRAWN);
            for (Entity other : others.subList(0, Math.min(DRAWN, others.size()))) {
                nodes.putIfAbsent(other, node(other, false));
                edges.add(new Edge(other.id(), p.entity.id(), p.relationship));
            }
        }
        if (tx.getCore().hasTransfer()) {
            hidden += money(nodes, edges, self, tx.getCore().getTransfer().getPayerAccountHash(), tx.getCore().getTransfer().getBeneficiaryAccountHash());
        }
        return new Picture(List.copyOf(nodes.values()), edges, hidden);
    }

    /** The two accounts, who else paid the beneficiary, and where the money went from there. Returns how many are left out. */
    private int money(Map<Entity, Node> nodes, List<Edge> edges, Entity card, String payer, String payee) {
        nodes.put(account(payer), node(account(payer), true));
        nodes.put(account(payee), node(account(payee), true));
        edges.add(new Edge(card.id(), account(payer).id(), "LINKED_ACCOUNT"));
        List<Edge> transfers = new ArrayList<>();
        payers.getOrDefault(payee, Map.of()).keySet().stream().sorted().forEach(p -> transfers.add(new Edge(account(p).id(), account(payee).id(), "SAME_BENEFICIARY")));
        payees.getOrDefault(payee, Map.of()).keySet().stream().sorted().forEach(p -> transfers.add(new Edge(account(payee).id(), account(p).id(), "SAME_BENEFICIARY")));
        payers.getOrDefault(payer, Map.of()).keySet().stream().sorted().forEach(p -> transfers.add(new Edge(account(p).id(), account(payer).id(), "SAME_BENEFICIARY")));
        transfers.sort(Comparator.comparing(e -> !(e.from().equals(account(payer).id()) && e.to().equals(account(payee).id())))); // this payment is always drawn
        transfers.stream().limit(DRAWN).forEach(e -> {
            edges.add(e);
            Stream.of(e.from(), e.to()).map(id -> account(id.substring("Account:".length()))).forEach(a -> nodes.putIfAbsent(a, node(a, false)));
        });
        return Math.max(0, transfers.size() - DRAWN);
    }

    private Node node(Entity e, boolean thisPayment) {
        return new Node(e.id(), e.type, label(e).name(), thisPayment);
    }

    private Label label(Entity e) {
        return labels.getOrDefault(e, Label.NONE);
    }

    private int labelled(List<Map.Entry<String, Instant>> others, Label label) {
        return (int) others.stream().filter(e -> label(card(e.getKey())) == label).count();
    }

    private static Entity account(String ref) {
        return new Entity("Account", ref);
    }

    private static Entity card(String ref) {
        return new Entity("Card", ref);
    }

    private static List<Place> places(EnrichedTransaction tx) {
        List<Place> places = new ArrayList<>();
        add(places, "Device", tx.getCore().getDeviceFingerprintHash(), "SHARED_DEVICE");
        add(places, "IPAddress", tx.getIp().getIpHash(), "USED_IP");
        add(places, "PhysicalAddress", tx.getCore().getShippingAddress().getAddressHash(), "SHARED_ADDRESS");
        return places;
    }

    private static void add(List<Place> places, String type, String ref, String relationship) {
        if (!ref.isEmpty()) {
            places.add(new Place(new Entity(type, ref), relationship));
        }
    }

    private static Instant at(EnrichedTransaction tx) {
        return Instant.ofEpochSecond(tx.getCore().getReceivedAt().getSeconds());
    }
}
