package io.verdictflow.console.application;

import io.verdictflow.console.application.DecisionStore.Decided;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.riskscoring.application.ComputeScore;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import java.util.random.RandomGenerator;

/** Plays a story: remembers what happened before, then decides its payment as the platform would. */
public final class PlayScenario {

    private final List<Scenario> scenarios;
    private final Function<RandomGenerator, Scenario.Play> everyday;
    private final History history;
    private final ComputeScore score;
    private final DecisionStore decisions;
    private final ReviewCases cases;
    private final DecisionFeed feed;

    /** {@code everyday} makes the payments between the stories. */
    public PlayScenario(List<Scenario> scenarios, Function<RandomGenerator, Scenario.Play> everyday, History history, ComputeScore score, DecisionStore decisions, ReviewCases cases, DecisionFeed feed) {
        this.scenarios = List.copyOf(scenarios);
        this.everyday = everyday;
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
        return scenarios.stream().filter(s -> s.id().equals(scenarioId)).findFirst().map(s -> settle(s.play().get()));
    }

    private RiskDecision settle(Scenario.Play play) {
        Decided d = decide(play);
        decisions.save(d);
        cases.openFor(d);
        feed.publish(d);
        return d.decision();
    }

    /** Everyday payments, and one in six is a story. That is far more fraud than in reality, or nothing would happen. */
    public void playAny(RandomGenerator random) {
        settle(random.nextInt(6) > 0 ? everyday.apply(random) : scenarios.get(random.nextInt(scenarios.size())).play().get());
    }

    /** Decides every story without storing it. The first decision of a new process is slow, and no visitor should wait for it. */
    public void rehearse() {
        scenarios.forEach(s -> decide(s.play().get()));
        history.forgetEverything();
    }

    private Decided decide(Scenario.Play play) {
        play.cards().forEach(history::describe);
        play.before().forEach(history::record);
        RiskDecision decision = score.compute(play.payment());
        history.record(play.payment());
        return new Decided(play.payment(), decision);
    }
}
