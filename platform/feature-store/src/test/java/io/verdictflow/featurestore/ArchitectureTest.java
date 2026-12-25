package io.verdictflow.featurestore;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void dependenciesPointInwards() {
        HexagonalRules.checkService("io.verdictflow.featurestore");
    }
}
