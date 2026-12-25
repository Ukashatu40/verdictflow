package io.verdictflow.console.adapter.in.schedule;

import io.verdictflow.console.application.DecisionFeed;
import io.verdictflow.console.application.PlayScenario;
import java.util.random.RandomGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;

/** Payments for the live feed while somebody watches, and a clean start every day. */
public final class Housekeeping {

    private static final Logger LOG = LoggerFactory.getLogger(Housekeeping.class);

    private final PlayScenario scenarios;
    private final DecisionFeed feed;
    private final Runnable forget;

    public Housekeeping(PlayScenario scenarios, DecisionFeed feed, Runnable forget) {
        this.scenarios = scenarios;
        this.feed = feed;
        this.forget = forget;
    }

    /** Nobody watches, nothing is decided: the free database may sleep. */
    @Scheduled(fixedDelayString = "${console.traffic-every}")
    void traffic() {
        if (feed.watching() > 0) {
            try {
                scenarios.playAny(RandomGenerator.getDefault());
            } catch (RuntimeException e) {
                LOG.warn("no payment for the feed: {}", e.toString());
            }
        }
    }

    @Scheduled(cron = "0 0 0 * * *", zone = "UTC")
    void newDay() {
        forget.run();
    }
}
