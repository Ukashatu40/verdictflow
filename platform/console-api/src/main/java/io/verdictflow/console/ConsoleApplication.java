package io.verdictflow.console;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import io.verdictflow.anomaly.application.DriftMonitor;
import io.verdictflow.anomaly.application.ScoreObserver;
import io.verdictflow.anomaly.application.ScoreTransaction;
import io.verdictflow.console.adapter.in.http.RequestLimits;
import io.verdictflow.console.adapter.in.schedule.Housekeeping;
import io.verdictflow.console.adapter.out.engines.InProcessEngines;
import io.verdictflow.console.adapter.out.features.SharedWindows;
import io.verdictflow.console.adapter.out.graph.InMemoryGraph;
import io.verdictflow.console.adapter.out.memory.PlatformHistory;
import io.verdictflow.console.adapter.out.models.ModelFacts;
import io.verdictflow.console.adapter.out.postgres.Database;
import io.verdictflow.console.adapter.out.postgres.PostgresAddress;
import io.verdictflow.console.adapter.out.postgres.PostgresCases;
import io.verdictflow.console.adapter.out.postgres.PostgresDecisions;
import io.verdictflow.console.adapter.out.rules.CatalogueFiles;
import io.verdictflow.console.adapter.out.scenarios.SampleScenarios;
import io.verdictflow.console.adapter.out.texts.TextFiles;
import io.verdictflow.console.application.CaseStore;
import io.verdictflow.console.application.CustomerWarnings;
import io.verdictflow.console.application.DecisionFeed;
import io.verdictflow.console.application.DecisionStore;
import io.verdictflow.console.application.History;
import io.verdictflow.console.application.Metrics;
import io.verdictflow.console.application.PlayScenario;
import io.verdictflow.console.application.ReviewCases;
import io.verdictflow.console.application.RuleBook;
import io.verdictflow.events.v1.RiskDecision;
import io.verdictflow.features.FeatureRegistry;
import io.verdictflow.graph.GraphPolicy;
import io.verdictflow.graph.GraphScorer;
import io.verdictflow.graphanalysis.application.AnalyseRelationships;
import io.verdictflow.graphanalysis.application.GraphObserver;
import io.verdictflow.ml.Deployment;
import io.verdictflow.ml.DriftWindow;
import io.verdictflow.ml.FeatureAssembler;
import io.verdictflow.ml.ModelPackage;
import io.verdictflow.ml.ModelScorer;
import io.verdictflow.ml.SelfTest;
import io.verdictflow.ml.onnx.OnnxRunner;
import io.verdictflow.risk.Decider;
import io.verdictflow.risk.RiskPolicy;
import io.verdictflow.riskscoring.application.ComputeScore;
import io.verdictflow.riskscoring.application.DecisionObserver;
import io.verdictflow.ruleengine.application.EvaluateTransaction;
import io.verdictflow.ruleengine.application.EvaluationObserver;
import io.verdictflow.rules.ReferenceData;
import io.verdictflow.rules.Rule;
import io.verdictflow.rules.RuleCompiler;
import io.verdictflow.rules.RuleSetFiles;
import io.verdictflow.rules.RuleSetHolder;
import io.verdictflow.rules.Truth;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

/** Demo mode: the decision path in one process. The engines are the use cases of the services, not copies of them. */
@SpringBootApplication
@EnableScheduling
public class ConsoleApplication {

    private static final Duration KEPT = Duration.ofHours(24);
    private static final Logger LOG = LoggerFactory.getLogger(ConsoleApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(ConsoleApplication.class, args);
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    FeatureRegistry featureRegistry(@Value("${platform.config-dir}") Path configs) {
        return FeatureRegistry.load(configs.resolve("features/windows.yaml"));
    }

    @Bean
    SharedWindows windows(FeatureRegistry registry) {
        return new SharedWindows(registry);
    }

    @Bean
    ReferenceData referenceData(@Value("${platform.config-dir}") Path configs) {
        return ReferenceData.load(configs.resolve("rules/reference-sample.yaml"));
    }

    @Bean
    EvaluateTransaction rules(@Value("${platform.config-dir}") Path configs, @Value("${console.rule-budget}") Duration budget, FeatureRegistry registry, ReferenceData reference, SharedWindows windows) {
        RuleSetHolder rules = new RuleSetHolder(RuleSetFiles.load(configs.resolve("rules"), new RuleCompiler(configs.resolve("rules/rule.schema.json"), registry)));
        return new EvaluateTransaction(rules, reference, windows, new QuietRules(), Runnable::run, budget);
    }

    /** Only the model that decides. Shadow models exist to be compared by operations, and here nobody does. */
    @Bean(destroyMethod = "close")
    ModelScorer model(@Value("${platform.config-dir}") Path configs, @Value("${console.model-dir}") Path models, @Value("${console.warm-up-calls}") int calls, FeatureAssembler assembler) {
        ModelPackage model = ModelPackage.load(models.resolve(Deployment.load(configs).champion()), assembler.names());
        ModelScorer scorer = new ModelScorer(model, new OnnxRunner(model.directory()), assembler.names());
        SelfTest.run(scorer, calls);
        return scorer;
    }

    @Bean
    FeatureAssembler featureAssembler(@Value("${platform.config-dir}") Path configs, FeatureRegistry registry, ReferenceData reference) {
        return FeatureAssembler.load(configs, registry, reference.countries());
    }

    @Bean
    ScoreTransaction models(ModelScorer model, FeatureAssembler assembler, SharedWindows windows) {
        String version = model.model().version();
        DriftMonitor drift = new DriftMonitor(version, new DriftWindow(model.model().reference(), Duration.ofHours(24)), assembler.names(), assembler.watched(), Long.MAX_VALUE, new QuietModels());
        return new ScoreTransaction(new Deployment(version, null, 0, List.of(), false), Map.of(version, model), assembler, windows, drift, new QuietModels(), Runnable::run);
    }

    @Bean
    GraphPolicy graphPolicy(@Value("${platform.config-dir}") Path configs) {
        return GraphPolicy.load(configs);
    }

    @Bean
    InMemoryGraph graph(GraphPolicy policy) {
        return new InMemoryGraph(policy);
    }

    @Bean(destroyMethod = "shutdown")
    ExecutorService engineExecutor() {
        return Executors.newVirtualThreadPerTaskExecutor();
    }

    @Bean
    ComputeScore computeScore(@Value("${platform.config-dir}") Path configs, EvaluateTransaction rules, ScoreTransaction models, InMemoryGraph graph, GraphPolicy policy, ExecutorService engineExecutor, Clock clock) {
        AnalyseRelationships relationships = new AnalyseRelationships(graph, new GraphScorer(policy), new QuietGraph(), engineExecutor);
        return new ComputeScore(new Decider(RiskPolicy.load(configs)), new InProcessEngines(rules, models, relationships, graph), engineExecutor, new LoggedDecisions(), clock);
    }

    @Bean
    History history(SharedWindows windows, InMemoryGraph graph) {
        return new PlatformHistory(windows, graph);
    }

    /** Creates or updates the tables before the first connection is used. */
    @Bean(destroyMethod = "close")
    HikariDataSource database(@Value("${console.postgres-uri}") String uri, @Value("${console.postgres-user}") String user, @Value("${console.postgres-password}") String password) {
        PostgresAddress address = PostgresAddress.of(uri, user, password);
        Flyway.configure().dataSource(address.jdbcUrl(), address.user(), address.password()).load().migrate();
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(address.jdbcUrl());
        config.setUsername(address.user());
        config.setPassword(address.password());
        config.setMaximumPoolSize(3);
        config.setMinimumIdle(0); // a free database sleeps when nobody is connected
        return new HikariDataSource(config);
    }

    @Bean
    Database console(HikariDataSource pool, Clock clock) {
        Database database = new Database(pool);
        database.forgetBefore(clock.instant().minus(KEPT));
        return database;
    }

    @Bean
    DecisionStore decisions(Database database) {
        return new PostgresDecisions(database);
    }

    @Bean
    CaseStore cases(Database database) {
        return new PostgresCases(database);
    }

    @Bean
    ReviewCases reviewCases(@Value("${platform.config-dir}") Path configs, CaseStore cases, DecisionStore decisions, History history, Clock clock) {
        return new ReviewCases(cases, decisions, history, TextFiles.deadlines(configs), clock);
    }

    @Bean
    RuleBook ruleBook(@Value("${platform.config-dir}") Path configs) {
        return new CatalogueFiles(configs.resolve("rules"));
    }

    @Bean
    Metrics metrics(DecisionStore decisions, CaseStore cases, ModelScorer model, Clock clock) {
        return new Metrics(decisions, cases, ModelFacts.read(model.model()), clock);
    }

    @Bean
    CustomerWarnings customerWarnings(@Value("${platform.config-dir}") Path configs) {
        return TextFiles.warnings(configs);
    }

    @Bean
    DecisionFeed feed() {
        return new DecisionFeed();
    }

    /** The web server starts after this, so the first visitor meets a warm process. */
    @Bean
    PlayScenario playScenario(@Value("${platform.config-dir}") Path configs, Clock clock, History history, ComputeScore score, DecisionStore decisions, ReviewCases cases, DecisionFeed feed, @Value("${console.rehearsals}") int rehearsals) {
        SampleScenarios samples = new SampleScenarios(clock);
        PlayScenario scenarios = new PlayScenario(samples.all(TextFiles.stories(configs)), samples::everyday, history, score, decisions, cases, feed);
        for (int i = 0; i < rehearsals; i++) {
            scenarios.rehearse();
        }
        return scenarios;
    }

    @Bean
    Housekeeping housekeeping(PlayScenario scenarios, DecisionFeed feed, History history, Database database, Clock clock) {
        return new Housekeeping(scenarios, feed, () -> {
            history.forgetEverything();
            database.forgetBefore(clock.instant().minus(KEPT));
        });
    }

    @Bean
    RequestLimits requestLimits(@Value("${console.limits.reads}") int reads, @Value("${console.limits.changes}") int changes, @Value("${console.limits.changes-of-all}") int changesOfAll,
                                @Value("${console.limits.largest-body}") int largestBody, @Value("${console.limits.address-header}") String addressHeader, Clock clock) {
        return new RequestLimits(new RequestLimits.Limits(reads, changes, changesOfAll, largestBody, addressHeader), clock);
    }

    /** Before the limits, so the console can also read a refusal. Without these headers a browser reports only that the call failed. */
    @Bean
    FilterRegistrationBean<CorsFilter> onlyTheConsole(@Value("${console.allowed-origins}") List<String> origins) {
        CorsConfiguration console = new CorsConfiguration();
        console.setAllowedOrigins(origins);
        console.setAllowedMethods(List.of("GET", "POST"));
        console.setAllowedHeaders(List.of("Content-Type"));
        console.setExposedHeaders(List.of("Retry-After"));
        console.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource paths = new UrlBasedCorsConfigurationSource();
        paths.registerCorsConfiguration("/api/**", console);
        FilterRegistrationBean<CorsFilter> first = new FilterRegistrationBean<>(new CorsFilter(paths));
        first.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return first;
    }

    /** One process has no metrics system to report to. A failed engine is still worth a line in the log. */
    private static final class LoggedDecisions implements DecisionObserver {

        @Override
        public void decided(RiskDecision decision) {}

        @Override
        public void engineError(Throwable error) {
            LOG.error("an engine failed", error);
        }
    }

    private static final class QuietRules implements EvaluationObserver {

        @Override
        public void ruleEvaluated(Rule rule, Truth result, long nanos, boolean shadow) {}

        @Override
        public void degraded() {}

        @Override
        public void shadowDropped() {}
    }

    private static final class QuietModels implements ScoreObserver {

        @Override
        public void scored(String version, boolean shadow, double probability, long nanos) {}

        @Override
        public void degraded() {}

        @Override
        public void shadowDropped() {}

        @Override
        public void inputDrift(String version, String feature, double psi) {}

        @Override
        public void scoreDrift(String version, double distance) {}
    }

    private static final class QuietGraph implements GraphObserver {

        @Override
        public void analysed(GraphScorer.Findings findings, boolean degraded) {}

        @Override
        public void updated(String topic, int events, Duration lag) {}

        @Override
        public void rejected(String topic) {}

        @Override
        public void refreshed(double modularity, int communities, int suspicious) {}

        @Override
        public void pruned(long edges) {}

        @Override
        public void repaired(int checked, int incomplete) {}
    }
}
