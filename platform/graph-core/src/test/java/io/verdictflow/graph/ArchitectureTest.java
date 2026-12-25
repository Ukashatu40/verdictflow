package io.verdictflow.graph;

import io.verdictflow.architecture.HexagonalRules;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    @Test
    void theCoreIsPlainJava() {
        HexagonalRules.checkCore("io.verdictflow.graph");
    }
}
