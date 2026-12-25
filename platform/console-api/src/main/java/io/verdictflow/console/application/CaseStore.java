package io.verdictflow.console.application;

import io.verdictflow.services.v1.Case;
import java.util.List;
import java.util.Optional;

/** Port to the stored cases. */
public interface CaseStore {

    void open(Case c);

    Optional<Case> find(String caseId);

    /** Undecided cases first, the most urgent at the top. */
    List<Case> list(int limit);

    /** Stores the case if nobody changed it since: the stored version must be one below the new one. */
    boolean replace(Case c);
}
