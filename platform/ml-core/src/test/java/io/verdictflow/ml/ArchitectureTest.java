package io.verdictflow.ml;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void dependenciesPointInwards() {
        HexagonalRules.checkCore("io.verdictflow.ml");
    }
}
