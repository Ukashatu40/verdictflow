package io.verdictflow.riskscoring;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void dependenciesPointInwards() {
        HexagonalRules.checkService("io.verdictflow.riskscoring");
    }
}
