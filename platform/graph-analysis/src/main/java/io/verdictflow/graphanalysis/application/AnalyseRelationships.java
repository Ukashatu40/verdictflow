package io.verdictflow.graphanalysis.application;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.graph.GraphReader;
import io.verdictflow.graph.GraphReader.Match;
import io.verdictflow.graph.GraphScorer;
import io.verdictflow.graph.GraphScorer.Findings;
import io.verdictflow.graph.Neighbour;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;

/**
 * The use case of the decision path: what does the graph know about this transaction? The neighbourhood and the fraud
 * patterns are read at the same time. Without the patterns the answer is still useful, so it is only marked degraded.
 */
public final class AnalyseRelationships {

    public record Result(Findings findings, boolean degraded) {}

    private final GraphReader graph;
    private final GraphScorer scorer;
    private final GraphObserver observer;
    private final Executor executor;

    public AnalyseRelationships(GraphReader graph, GraphScorer scorer, GraphObserver observer, Executor executor) {
        this.graph = graph;
        this.scorer = scorer;
        this.observer = observer;
        this.executor = executor;
    }

    public Result analyse(EnrichedTransaction tx) {
        CompletableFuture<List<Match>> patterns = CompletableFuture.supplyAsync(() -> graph.templates(tx), executor);
        List<Neighbour> neighbours = graph.neighbours(tx);
        List<Match> matches = List.of();
        boolean degraded = false;
        try {
            matches = patterns.join();
        } catch (CompletionException e) {
            degraded = true;
        }
        Findings findings = scorer.score(neighbours, matches);
        observer.analysed(findings, degraded);
        return new Result(findings, degraded);
    }
}
