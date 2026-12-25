package io.verdictflow.console.adapter.out.models;

import com.google.protobuf.Timestamp;
import io.verdictflow.ml.ModelPackage;
import io.verdictflow.services.v1.ModelStat;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.ZoneOffset;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** What the training wrote down about the model. SIMULATED: measured on synthetic payments. */
public final class ModelFacts {

    private ModelFacts() {}

    public static ModelStat read(ModelPackage model) {
        try {
            JsonNode root = new ObjectMapper().readTree(Files.readString(model.directory().resolve("model.json")));
            return ModelStat.newBuilder().setModelId(model.id()).setModelVersion(model.version()).setAuc(root.at("/validation/roc_auc").asDouble()).setRecall(root.at("/validation/recall_at_fpr_1.0%").asDouble())
                    .setComputedOn(Timestamp.newBuilder().setSeconds(LocalDate.parse(root.at("/training/trained_on").asString()).atStartOfDay(ZoneOffset.UTC).toEpochSecond())).build();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
