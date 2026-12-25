package io.verdictflow.gateway;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void dependenciesPointInwards() {
        HexagonalRules.checkService("io.verdictflow.gateway");
    }
}
