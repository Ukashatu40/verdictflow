package io.verdictflow.console.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import java.util.List;

/** Port to the picture around a payment: its card, what it used, and who else used that. */
public interface GraphExplorer {

    record Node(String id, String type, String label, boolean thisPayment) {}

    record Edge(String from, String to, String relationship) {}

    /** {@code hidden}: cards that are left out because the picture would be unreadable. */
    record Picture(List<Node> nodes, List<Edge> edges, int hidden) {}

    Picture around(EnrichedTransaction tx);
}
