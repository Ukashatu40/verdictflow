package io.verdictflow.graphanalysis;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void dependenciesPointInwards() {
        HexagonalRules.checkService("io.verdictflow.graphanalysis");
    }
}
