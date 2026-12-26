package io.verdictflow.console;

import static org.assertj.core.api.Assertions.assertThat;

import com.networknt.schema.InputFormat;
import com.networknt.schema.Schema;
import com.networknt.schema.SchemaRegistry;
import com.networknt.schema.SpecificationVersion;
import io.verdictflow.console.application.CaseStore;
import io.verdictflow.console.application.Deadlines;
import io.verdictflow.console.application.DecisionStore;
import io.verdictflow.services.v1.Case;
import io.verdictflow.services.v1.CaseStatus;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;
import tools.jackson.dataformat.yaml.YAMLMapper;

/** The whole console-api over HTTP with a real database. Every answer must fit the OpenAPI file. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class ConsoleApiTest {

    private static final Path REPOSITORY = Path.of(System.getProperty("repo.root", "../.."));
    private static final GenericContainer<?> POSTGRES = new GenericContainer<>("postgres:18-alpine").withEnv("POSTGRES_USER", "console").withEnv("POSTGRES_PASSWORD", "console").withExposedPorts(5432)
            .waitingFor(Wait.forLogMessage(".*ready to accept connections.*", 2));
    private static final JsonNode API = api();

    @LocalServerPort
    int port;
    @Autowired
    CaseStore cases;
    @Autowired
    DecisionStore decisions;

    private final HttpClient http = HttpClient.newHttpClient();

    @DynamicPropertySource
    static void settings(DynamicPropertyRegistry r) {
        POSTGRES.start();
        r.add("console.postgres-uri", () -> "jdbc:postgresql://" + POSTGRES.getHost() + ":" + POSTGRES.getMappedPort(5432) + "/console");
        r.add("console.postgres-password", () -> "console");
        r.add("platform.config-dir", () -> REPOSITORY.resolve("configs").toString());
        r.add("console.model-dir", () -> REPOSITORY.resolve("platform/models").toString());
        r.add("console.rehearsals", () -> "1");
        r.add("console.limits.changes", () -> "1000");
        r.add("console.traffic-every", () -> "300ms");
    }

    @Test
    void storiesAreDecidedByAllThreeEnginesAndStored() throws Exception {
        assertThat(get("/api/v1/scenarios", "/scenarios", 200).get("scenarios")).hasSize(10);
        assertThat(play("ordinary").get("action").asString()).isEqualTo("DECISION_ACTION_AUTO_APPROVE");
        JsonNode takeover = play("account-takeover");
        assertThat(takeover.get("action").asString()).isEqualTo("DECISION_ACTION_AUTO_DECLINE");
        assertThat(takeover.get("triggeredRules").valueStream().map(r -> r.get("ruleId").asString())).contains("DEV-001");
        assertThat(takeover.get("topFeatures")).isNotEmpty();
        JsonNode testing = play("card-testing");
        assertThat(testing.get("contributions").valueStream()).allMatch(c -> c.get("available").asBoolean());
        assertThat(testing.get("topologyMatches").get(0).get("templateId").asString()).isEqualTo("GT-04");
        assertThat(testing.has("degraded")).isFalse();

        String id = testing.get("transactionId").asString();
        JsonNode payment = get("/api/v1/transactions/" + id, "/transactions/{id}", 200);
        assertThat(payment.get("amountMinor").asString()).isEqualTo("5000");
        assertThat(payment.get("merchantName").asString()).isEqualTo("Example Gifts");
        assertThat(get("/api/v1/transactions/" + id + "/risk-score", "/transactions/{id}/risk-score", 200).has("explanation")).isFalse();
        assertThat(get("/api/v1/transactions/" + id + "/risk-score?includeExplanation=true", "/transactions/{id}/risk-score", 200).get("explanation")).isEqualTo(testing);
        JsonNode picture = get("/api/v1/transactions/" + id + "/graph", "/transactions/{id}/graph", 200);
        assertThat(picture.get("nodes")).hasSize(1 + 2 + 24); // the card, its device and address, and as many other cards as are drawn
        assertThat(picture.get("hidden").asInt()).isEqualTo(20);
        assertThat(get("/api/v1/decisions?limit=1", "/decisions", 200).get("decisions").get(0).get("transactionId").asString()).isNotEmpty();
    }

    /** Story, decision, a rule that must be among the reasons, and the warning of the customer. */
    @ParameterizedTest(name = "{0}")
    @CsvSource({
            "ordinary, AUTO_APPROVE, , ",
            "savings-group, AUTO_APPROVE, , ",
            "new-phone, MANUAL_REVIEW, DEV-001, payment-stopped",
            "sim-swap, AUTO_DECLINE, TRF-001, sim-changed",
            "transfer-scam, STEP_UP_AUTH, TRF-002, transfer-warning",
            "mule-account, AUTO_DECLINE, TRF-004, risky-account",
            "ussd-night, AUTO_DECLINE, TRF-003, ussd-night",
            "pos-agent, AUTO_DECLINE, AGT-001, pos-moved",
            "account-takeover, AUTO_DECLINE, DEV-002, payment-stopped",
            "card-testing, AUTO_DECLINE, VEL-005, payment-stopped"})
    void everyStoryEndsAsItsTextSays(String story, String action, String rule, String warning) throws Exception {
        JsonNode decision = play(story);
        List<String> rules = decision.path("triggeredRules").valueStream().map(r -> r.get("ruleId").asString()).toList();
        assertThat(decision.get("action").asString()).as(rules + " " + decision.path("riskScore")).isEqualTo("DECISION_ACTION_" + action);
        JsonNode told = get("/api/v1/transactions/" + decision.get("transactionId").asString() + "/warning", "/transactions/{id}/warning", 200).path("warning");
        if (rule == null) {
            assertThat(told.isMissingNode()).isTrue();
        } else {
            assertThat(rules).contains(rule);
            assertThat(told.get("id").asString()).isEqualTo(warning);
            assertThat(told.get("texts").properties()).hasSize(3);
        }
    }

    @Test
    void aMuleAccountIsSeenInTheGraph() throws Exception {
        JsonNode decision = play("mule-account");
        assertThat(decision.get("topologyMatches").valueStream().map(m -> m.get("templateId").asString())).contains("GT-03");
        JsonNode picture = get("/api/v1/transactions/" + decision.get("transactionId").asString() + "/graph", "/transactions/{id}/graph", 200);
        assertThat(picture.get("nodes").valueStream().filter(n -> n.get("type").asString().equals("Account"))).as("8 payers, the mule, and where the money goes").hasSize(10);
    }

    /** Payment on Friday. 14 working days later is a Thursday. */
    @Test
    void deadlinesCountWorkingDaysAndStartWithTheComplaint() throws Exception {
        assertThat(Deadlines.addWorkingDays(Instant.parse("2026-12-25T09:00:00Z"), 14)).isEqualTo(Instant.parse("2027-01-14T09:00:00Z"));
        String payment = play("sim-swap").get("transactionId").asString();
        String id = openCase(payment);
        post("/api/v1/cases/" + id + "/assignment", "{\"analystId\":\"analyst-1\",\"expectedVersion\":1}", 200);
        JsonNode decided = post("/api/v1/cases/" + id + "/decision", "{\"disposition\":\"CASE_DISPOSITION_CONFIRMED_FRAUD\",\"justification\":\"CUSTOMER_DENIED_PAYMENT\",\"expectedVersion\":2}", 200);
        assertThat(decided.at("/case/deadlines").valueStream().map(d -> d.get("id").asString())).containsExactly("notify-other-bank", "conclude-investigation", "refund");
    }

    @Test
    void aCaseIsTakenThenDecidedAndOnlyOnce() throws Exception {
        String payment = play("account-takeover").get("transactionId").asString();
        String id = openCase(payment);
        String decision = "{\"disposition\":\"CASE_DISPOSITION_CONFIRMED_FRAUD\",\"justification\":\"CUSTOMER_DENIED_PAYMENT\",\"expectedVersion\":%d}";

        assertThat(post("/api/v1/cases/" + id + "/decision", decision.formatted(1), 400).get("code").asInt()).as("not assigned").isEqualTo(9);
        post("/api/v1/cases/" + id + "/assignment", "{\"analystId\":\"analyst-1\",\"expectedVersion\":1}", 200);
        assertThat(post("/api/v1/cases/" + id + "/assignment", "{\"analystId\":\"analyst-2\",\"expectedVersion\":1}", 409).get("code").asInt()).as("somebody was faster").isEqualTo(10);
        assertThat(post("/api/v1/cases/" + id + "/decision", decision.formatted(2), 200).get("case").get("status").asString()).isEqualTo("CASE_STATUS_RESOLVED");
        post("/api/v1/cases/" + id + "/decision", decision.formatted(3), 400);

        JsonNode device = get("/api/v1/transactions/" + payment + "/graph", "/transactions/{id}/graph", 200).get("nodes").valueStream().filter(n -> n.get("type").asString().equals("Device")).findFirst().orElseThrow();
        assertThat(device.get("label").asString()).as("the new device belongs to the fraudster").isEqualTo("CONFIRMED");
        assertThat(get("/api/v1/dashboard/metrics?view=DASHBOARD_VIEW_RULE_EFFECTIVENESS", "/dashboard/metrics", 200).toString()).contains("truePositives");
    }

    @Test
    void nothingThatSomebodyTypesIsStored() throws Exception {
        String id = openCase(play("account-takeover").get("transactionId").asString());
        post("/api/v1/cases/" + id + "/assignment", "{\"analystId\":\"somebody\",\"expectedVersion\":1}", 400);
        post("/api/v1/cases/" + id + "/assignment", "{\"analystId\":\"analyst-1\",\"expectedVersion\":1}", 200);
        post("/api/v1/cases/" + id + "/decision", "{\"disposition\":\"CASE_DISPOSITION_FALSE_POSITIVE\",\"justification\":\"my card is 4000001234567899\",\"expectedVersion\":2}", 400);
        post("/api/v1/cases/" + id + "/decision", "{\"disposition\":\"CASE_DISPOSITION_FALSE_POSITIVE\",\"justification\":\"USUAL_BEHAVIOUR\"}", 400);
        post("/api/v1/cases/" + id + "/decision", "not json", 400);
        assertThat(cases.find(id).orElseThrow().getStatus()).isEqualTo(CaseStatus.CASE_STATUS_ASSIGNED);
    }

    @Test
    void rulesAndDashboardFitTheContract() throws Exception {
        assertThat(get("/api/v1/rules", "/rules", 200).get("rules")).hasSizeGreaterThan(15);
        assertThat(get("/api/v1/rules/DEV-001", "/rules/{id}", 200).get("when")).isNotEmpty();
        play("ordinary");
        for (String view : List.of("FRAUD_STATISTICS", "RULE_EFFECTIVENESS", "MODEL_PERFORMANCE", "CASE_BACKLOG")) {
            get("/api/v1/dashboard/metrics?view=DASHBOARD_VIEW_" + view, "/dashboard/metrics", 200);
        }
        play("card-testing");
        JsonNode buckets = get("/api/v1/dashboard/metrics?view=DASHBOARD_VIEW_FRAUD_STATISTICS", "/dashboard/metrics", 200).get("fraudStatistics").get("buckets");
        long all = buckets.valueStream().mapToLong(b -> b.path("processedAmountMinor").asLong(0)).sum();
        long declined = buckets.valueStream().mapToLong(b -> b.path("declinedAmountMinor").asLong(0)).sum();
        assertThat(declined).isPositive().isLessThan(all);
    }

    @Test
    void wrongRequestsGetAnErrorOfTheContract() throws Exception {
        for (String path : List.of("/api/v1/rules/NO-1", "/api/v1/transactions/none/graph", "/api/v1/nothing")) {
            validate(send(HttpRequest.newBuilder(uri(path)).build(), 404), "#/components/responses/Error/content/application~1json/schema");
        }
        send(HttpRequest.newBuilder(uri("/api/v1/dashboard/metrics?view=DASHBOARD_VIEW_GEO_HEATMAP")).build(), 400);
        send(HttpRequest.newBuilder(uri("/api/v1/decisions?limit=many")).build(), 400);
        post("/api/v1/scenarios/none/runs", "", 404);
        post("/api/v1/scenarios/ordinary/runs", "x".repeat(3000), 413);
    }

    @Test
    void onlyTheConsoleMayCallFromABrowser() throws Exception {
        System.setProperty("jdk.httpclient.allowRestrictedHeaders", "origin");
        var mine = http.send(HttpRequest.newBuilder(uri("/api/v1/rules")).header("Origin", "http://localhost:5173").build(), HttpResponse.BodyHandlers.ofString());
        assertThat(mine.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:5173");
        var refused = http.send(HttpRequest.newBuilder(uri("/api/v1/scenarios/ordinary/runs")).header("Origin", "http://localhost:5173").POST(HttpRequest.BodyPublishers.ofString("x".repeat(3000))).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(refused.statusCode()).isEqualTo(413);
        assertThat(refused.headers().firstValue("Access-Control-Allow-Origin")).as("the console can read a refusal").contains("http://localhost:5173");
        assertThat(http.send(HttpRequest.newBuilder(uri("/api/v1/rules")).header("Origin", "https://other.example").build(), HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(403);
    }

    @Test
    void whoeverWatchesSeesPaymentsArrive() throws Exception {
        var stream = http.sendAsync(HttpRequest.newBuilder(uri("/api/v1/decisions/stream")).build(), HttpResponse.BodyHandlers.ofLines()).get(10, TimeUnit.SECONDS);
        try (var lines = stream.body()) {
            String data = lines.filter(l -> l.startsWith("data:")).findFirst().orElseThrow();
            validate(new YAMLMapper().readTree(data.substring(5)), "#/components/schemas/FeedLine");
        }
    }

    private String openCase(String payment) {
        String id = UUID.randomUUID().toString();
        cases.open(Case.newBuilder().setCaseId(id).setTransactionId(payment).setStatus(CaseStatus.CASE_STATUS_OPEN).setCreatedAt(com.google.protobuf.Timestamp.newBuilder().setSeconds(System.currentTimeMillis() / 1000)).setVersion(1).build());
        return id;
    }

    private JsonNode play(String scenario) throws Exception {
        JsonNode decision = post("/api/v1/scenarios/" + scenario + "/runs", "", 200);
        validate(decision, "#/components/schemas/RiskDecision");
        return decision;
    }

    private JsonNode get(String path, String operation, int status) throws Exception {
        JsonNode answer = send(HttpRequest.newBuilder(uri(path)).build(), status);
        validate(answer, "#/paths/" + ("/api/v1" + operation).replace("/", "~1") + "/get/responses/200/content/application~1json/schema");
        return answer;
    }

    private JsonNode post(String path, String body, int status) throws Exception {
        return send(HttpRequest.newBuilder(uri(path)).header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), status);
    }

    private JsonNode send(HttpRequest request, int status) throws Exception {
        var response = http.send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(request.uri() + " " + response.body()).isEqualTo(status);
        return new YAMLMapper().readTree(response.body());
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private static void validate(JsonNode answer, String pointer) {
        ObjectNode schema = (ObjectNode) API.deepCopy();
        schema.put("$ref", pointer);
        Schema compiled = SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12).getSchema(schema.toString(), InputFormat.JSON);
        assertThat(compiled.validate(answer.toString(), InputFormat.JSON)).as(pointer + " " + answer).isEmpty();
    }

    /** Both files as one document. A field that the public API does not name is an error too, so objects with fixed fields are closed. */
    private static JsonNode api() {
        try {
            Path files = REPOSITORY.resolve("api-specs/openapi");
            ObjectNode common = (ObjectNode) new YAMLMapper().readTree(Files.readString(files.resolve("fraud-api.v1.yaml")));
            common.at("/components/schemas").valueStream().filter(s -> s.has("properties") && !s.has("additionalProperties")).forEach(s -> ((ObjectNode) s).put("additionalProperties", false));
            ObjectNode console = (ObjectNode) new YAMLMapper().readTree(Files.readString(files.resolve("console-api.v1.yaml")).replace("./fraud-api.v1.yaml#", "#"));
            ((ObjectNode) common.at("/components/schemas")).setAll((ObjectNode) console.at("/components/schemas"));
            ((ObjectNode) console.at("/components")).set("schemas", common.at("/components/schemas"));
            return console;
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }
}
