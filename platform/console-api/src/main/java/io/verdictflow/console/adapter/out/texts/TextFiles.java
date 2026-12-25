package io.verdictflow.console.adapter.out.texts;

import io.verdictflow.common.v1.Channel;
import io.verdictflow.console.application.CustomerWarnings;
import io.verdictflow.console.application.CustomerWarnings.Text;
import io.verdictflow.console.application.CustomerWarnings.Warning;
import io.verdictflow.console.application.Deadlines;
import io.verdictflow.console.application.Deadlines.Deadline;
import io.verdictflow.console.application.Deadlines.Start;
import io.verdictflow.console.application.Scenario.Words;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;
import tools.jackson.databind.JsonNode;
import tools.jackson.dataformat.yaml.YAMLMapper;

/** What people read, from configs/. A text that lacks a language stops the start: nobody would notice it later. */
public final class TextFiles {

    private TextFiles() {}

    /** Story id to language to words, in the order of the file. */
    public static Map<String, Map<String, Words>> stories(Path configs) {
        JsonNode root = read(configs.resolve("demo/stories.yaml"));
        Map<String, Map<String, Words>> stories = new LinkedHashMap<>();
        root.get("stories").forEach(s -> stories.put(s.get("id").asString(), inEveryLanguage(root, s, n -> new Words(text(n, "title"), text(n, "description")))));
        return stories;
    }

    public static CustomerWarnings warnings(Path configs) {
        JsonNode root = read(configs.resolve("notification/customer-warnings.yaml"));
        List<Warning> warnings = new ArrayList<>();
        root.get("warnings").forEach(w -> warnings.add(new Warning(text(w, "id"), StreamSupport.stream(w.get("rules").spliterator(), false).map(JsonNode::asString).collect(Collectors.toUnmodifiableSet()), text(w, "to"),
                inEveryLanguage(root, w, n -> new Text(text(n, "title"), text(n, "text"))))));
        return new CustomerWarnings(warnings);
    }

    public static Deadlines deadlines(Path configs) {
        JsonNode root = read(configs.resolve("case-management/deadlines.yaml"));
        List<Deadline> all = new ArrayList<>();
        root.get("deadlines").forEach(d -> all.add(new Deadline(text(d, "id"), Start.valueOf(text(d, "from").toUpperCase(Locale.ROOT)),
                Duration.ofHours(d.path("hours").asInt(0)).plusMinutes(d.path("minutes").asInt(0)), d.path("working_days").asInt(0), text(d, "what"), text(d, "source"))));
        return new Deadlines(StreamSupport.stream(root.get("channels").spliterator(), false).map(c -> Channel.valueOf("CHANNEL_" + c.asString())).collect(Collectors.toUnmodifiableSet()), List.copyOf(all));
    }

    private static <T> Map<String, T> inEveryLanguage(JsonNode root, JsonNode entry, Function<JsonNode, T> read) {
        Map<String, T> texts = new LinkedHashMap<>();
        for (JsonNode language : root.get("languages")) {
            JsonNode words = entry.get(language.asString());
            if (words == null) {
                throw new IllegalArgumentException(entry.path("id").asString() + " has no text in the language " + language.asString());
            }
            texts.put(language.asString(), read.apply(words));
        }
        return texts;
    }

    private static String text(JsonNode node, String name) {
        String value = node.path(name).asString("");
        if (value.isBlank()) {
            throw new IllegalArgumentException("an entry without " + name);
        }
        return value;
    }

    private static JsonNode read(Path file) {
        try {
            return new YAMLMapper().readTree(Files.readString(file));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
