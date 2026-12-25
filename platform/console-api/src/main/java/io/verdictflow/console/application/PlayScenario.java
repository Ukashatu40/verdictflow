package io.verdictflow.console.application;

import io.verdictflow.console.application.DecisionStore.Decided;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.riskscoring.application.ComputeScore;
import java.util.List;
import java.util.Optional;
import java.util.random.RandomGenerator;

/** Plays a story: remembers what happened before, then decides its payment as the platform would. */
public final class PlayScenario {

    private final List<Scenario> scenarios;
    private final History history;
    private final ComputeScore score;
    private final DecisionStore decisions;
    private final ReviewCases cases;
    private final DecisionFeed feed;

    public PlayScenario(List<Scenario> scenarios, History history, ComputeScore score, DecisionStore decisions, ReviewCases cases, DecisionFeed feed) {
        this.scenarios = List.copyOf(scenarios);
        this.history = history;
        this.score = score;
        this.decisions = decisions;
        this.cases = cases;
        this.feed = feed;
    }

    public List<Scenario> scenarios() {
        return scenarios;
    }

    /** Empty when there is no such scenario. */
    public Optional<RiskDecision> play(String scenarioId) {
        return scenarios.stream().filter(s -> s.id().equals(scenarioId)).findFirst().map(s -> {
            Decided d = decide(s);
            decisions.save(d);
            cases.openFor(d);
            feed.publish(d);
            return d.decision();
        });
    }

    /** Ordinary payments with an attack now and then, as a bank would see them. More attacks than in reality, or nothing would happen. */
    public void playAny(RandomGenerator random) {
        play(scenarios.get(random.nextInt(4) > 0 ? 0 : random.nextInt(scenarios.size())).id());
    }

    /** Decides every story without storing it. The first decision of a new process is slow, and no visitor should wait for it. */
    public void rehearse() {
        scenarios.forEach(this::decide);
        history.forgetEverything();
    }

    private Decided decide(Scenario s) {
        Scenario.Play play = s.play().get();
        play.cards().forEach(history::describe);
        play.before().forEach(history::record);
        RiskDecision decision = score.compute(play.payment());
        history.record(play.payment());
        return new Decided(play.payment(), decision);
    }
}
