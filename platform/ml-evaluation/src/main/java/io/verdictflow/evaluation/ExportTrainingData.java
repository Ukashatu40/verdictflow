package io.verdictflow.evaluation;

import io.verdictflow.common.v1.TransactionCore;
import io.verdictflow.features.FeatureRegistry;
import io.verdictflow.features.InMemoryWindows;
import io.verdictflow.ml.FeatureAssembler;
import io.verdictflow.rules.ReferenceData;
import io.verdictflow.simulation.DatasetFile;
import io.verdictflow.simulation.LabelledTransaction;
import java.io.PrintWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;

/**
 * Writes the model input of every historical transaction, as it would have been at the time of the decision. The windows
 * are rebuilt in the order of receipt, so no row contains anything that happened later.
 *
 * <p>Arguments: configuration directory, dataset directory, output file.
 */
public final class ExportTrainingData {

    private ExportTrainingData() {}

    public static void main(String[] args) throws Exception {
        Path configs = Path.of(args[0]);
        FeatureRegistry registry = FeatureRegistry.load(configs.resolve("features/windows.yaml"));
        FeatureAssembler assembler = FeatureAssembler.load(configs, registry, ReferenceData.load(configs.resolve("rules/reference-sample.yaml")).countries());
        InMemoryWindows windows = new InMemoryWindows(registry);
        long rows = 0;
        try (PrintWriter out = new PrintWriter(Files.newBufferedWriter(Path.of(args[2])))) {
            out.println("transaction_id,card,at,fraud,pattern," + String.join(",", assembler.names()));
            for (LabelledTransaction item : DatasetFile.read(Path.of(args[1]))) {
                Map<String, Object> store = windows.apply(item.transaction(), true, registry.features());
                store.putAll(item.batchFeatures());
                TransactionCore core = item.transaction().getCore();
                StringBuilder line = new StringBuilder().append(core.getTransactionId()).append(',').append(core.getCardNumberHash()).append(',').append(core.getReceivedAt().getSeconds())
                        .append(',').append(item.fraud() ? 1 : 0).append(',').append(item.pattern());
                for (float v : assembler.assemble(item.transaction(), store, Set.of()).values()) {
                    line.append(',');
                    if (!Float.isNaN(v)) {
                        line.append(v);
                    }
                }
                out.println(line);
                rows++;
            }
        }
        System.out.println(rows + " rows, " + assembler.names().size() + " features -> " + args[2]);
    }
}
