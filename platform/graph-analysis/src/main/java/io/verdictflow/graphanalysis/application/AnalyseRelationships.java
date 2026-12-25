package io.verdictflow.graphanalysis.application;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.graph.GraphReader.Match;
import io.verdictflow.graph.GraphReader;
import io.verdictflow.graph.GraphScorer.Findings;
import io.verdictflow.graph.GraphScorer;
import io.verdictflow.graph.Neighbour;
import io.verdictflow.services.v1.AnalyseRelationshipsResponse;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;

/**
 * The use case of the decision path: what does the graph know about this transaction? The neighbourhood and the fraud
 * patterns are read at the same time. Without the patterns the answer is still useful, so it is only marked degraded.
 */
public final class AnalyseRelationships {

    public record Result(Findings findings, boolean degraded) {

        /** {@code asOf}: time of the newest event in the graph. */
        public AnalyseRelationshipsResponse toResponse(Optional<Instant> asOf) {
            Findings f = findings;
            AnalyseRelationshipsResponse.Builder response = AnalyseRelationshipsResponse.newBuilder().setGraphScore(f.score()).setCommunityId(f.communityId()).setCommunitySuspicionScore(f.communitySuspicion())
                    .setCentralityRank(f.centralityRank()).setNewConnections7D(f.newConnections()).addAllTopologyMatches(f.matches()).addAllRelationships(f.relationships()).setDegraded(degraded).setCardUsedByFraudsterBefore(f.usedByFraudsterBefore());
            f.hopsToFraud().ifPresent(response::setHopsToKnownFraud);
            asOf.ifPresent(t -> response.setGraphAsOf(Timestamp.newBuilder().setSeconds(t.getEpochSecond()).setNanos(t.getNano())));
            return response.build();
        }
    }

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
