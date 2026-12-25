package io.verdictflow.console.application;

import io.verdictflow.console.application.DecisionStore.Decided;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Consumer;

/** Tells everybody who watches about each new decision. */
public final class DecisionFeed {

    private final List<Consumer<Decided>> watchers = new CopyOnWriteArrayList<>();

    /** Run the result to stop watching. */
    public Runnable watch(Consumer<Decided> watcher) {
        watchers.add(watcher);
        return () -> watchers.remove(watcher);
    }

    public int watching() {
        return watchers.size();
    }

    void publish(Decided d) {
        watchers.forEach(w -> w.accept(d));
    }
}
