package io.verdictflow.console.adapter.out.features;

import io.verdictflow.common.v1.EnrichedTransaction;
import io.verdictflow.features.FeatureReader;
import io.verdictflow.features.FeatureRegistry;
import io.verdictflow.features.FeatureRegistry.Feature;
import io.verdictflow.features.InMemoryWindows;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The feature store in memory, for one process. Rules and models read the same windows. */
public final class SharedWindows implements FeatureReader {

    private final FeatureRegistry registry;
    private InMemoryWindows windows;
    private final Map<String, Map<String, Object>> batch = new HashMap<>();

    public SharedWindows(FeatureRegistry registry) {
        this.registry = registry;
        this.windows = new InMemoryWindows(registry);
    }

    @Override
    public synchronized Features recordAndRead(EnrichedTransaction tx, Set<String> names) {
        List<Feature> wanted = new ArrayList<>();
        Set<String> unavailable = new HashSet<>();
        Map<String, Object> known = batch.getOrDefault(tx.getCore().getCardNumberHash(), Map.of());
        Map<String, Object> values = new HashMap<>();
        for (String name : names) {
            if (registry.batchFeatures().contains(name)) {
                if (known.containsKey(name)) {
                    values.put(name, known.get(name));
                }
            } else {
                registry.feature(name).ifPresentOrElse(wanted::add, () -> unavailable.add(name));
            }
        }
        values.putAll(windows.apply(tx, true, wanted));
        return new Features(values, unavailable);
    }

    public synchronized void record(EnrichedTransaction tx) {
        windows.apply(tx, true, List.of());
    }

    public synchronized void describe(String card, Map<String, Object> features) {
        batch.put(card, Map.copyOf(features));
    }

    public synchronized void clear() {
        windows = new InMemoryWindows(registry);
        batch.clear();
    }

    public synchronized int cards() {
        return batch.size();
    }
}
