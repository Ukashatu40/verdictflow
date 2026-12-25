package io.verdictflow.console.adapter.out.memory;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.console.adapter.out.features.SharedWindows;
import io.verdictflow.console.adapter.out.graph.InMemoryGraph;
import io.verdictflow.console.application.History;
import java.util.Map;

/** Everything that one process remembers. Forgets it all before the memory of a small server is full. */
public final class PlatformHistory implements History {

    private static final int MOST_CARDS = 20_000;

    private final SharedWindows windows;
    private final InMemoryGraph graph;

    public PlatformHistory(SharedWindows windows, InMemoryGraph graph) {
        this.windows = windows;
        this.graph = graph;
    }

    @Override
    public void describe(String card, Map<String, Object> batch) {
        if (windows.cards() >= MOST_CARDS) {
            forgetEverything();
        }
        windows.describe(card, batch);
    }

    @Override
    public void record(EnrichedTransaction tx) {
        windows.record(tx);
        graph.record(tx);
    }

    @Override
    public void confirmFraud(EnrichedTransaction tx) {
        graph.confirmFraud(tx);
    }

    @Override
    public void forgetEverything() {
        windows.clear();
        graph.clear();
    }
}
