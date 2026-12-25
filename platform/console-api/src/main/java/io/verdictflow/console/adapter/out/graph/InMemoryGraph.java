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
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The fraud graph in memory, for one process and a few thousand payments. Answers the questions of the decision path like
 * configs/graph/queries/lookup.cypher. Of the patterns it knows the device farm (GT-04); it has no communities.
 */
public final class InMemoryGraph implements GraphReader, GraphExplorer {

    private static final int DRAWN = 24;

    private record Entity(String type, String ref) {

        String id() {
            return type + ":" + ref;
        }
    }

    private record Place(Entity entity, String relationship) {}

    private final GraphPolicy policy;
    /** For each device or address: the cards that used it, and since when. */
    private final Map<Entity, Map<String, Instant>> cards = new HashMap<>();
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
        newest = newest == null || at.isAfter(newest) ? at : newest;
    }

    /** As FraudLabels of graph-analysis: the card belongs to the victim, and a device that was new to it to the fraudster. */
    public synchronized void confirmFraud(EnrichedTransaction tx) {
        labels.put(card(tx.getCore().getCardNumberHash()), Label.COMPROMISED);
        if (tx.getDevice().getIsNewDevice() && !tx.getCore().getDeviceFingerprintHash().isEmpty()) {
            labels.put(new Entity("Device", tx.getCore().getDeviceFingerprintHash()), Label.CONFIRMED);
        }
    }

    public synchronized void clear() {
        cards.clear();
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
        return result;
    }

    @Override
    public synchronized List<Match> templates(EnrichedTransaction tx) {
        GraphPolicy.Template farm = policy.template("GT-04");
        Instant since = at(tx).minus(Duration.ofDays(policy.lookup().growthDays()));
        long used = cards.getOrDefault(new Entity("Device", tx.getCore().getDeviceFingerprintHash()), Map.of()).values().stream().filter(t -> !t.isBefore(since)).count();
        return used >= farm.size() ? List.of(new Match(farm.id(), (int) used)) : List.of();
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
        return new Picture(List.copyOf(nodes.values()), edges, hidden);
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
