package io.verdictflow.graphanalysis.application;

import io.verdictflow.graph.GraphScorer.Findings;
import java.time.Duration;

/** Port for metrics. */
public interface GraphObserver {

    void analysed(Findings findings, boolean degraded);

    /** {@code lag}: time between the newest event of the batch and now. */
    void updated(String topic, int events, Duration lag);

    void rejected(String topic);

    void refreshed(double modularity, int communities, int suspicious);

    void pruned(long edges);

    void repaired(int checked, int incomplete);
}
