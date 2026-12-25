package io.verdictflow.console.application;

import com.google.protobuf.Timestamp;
import io.verdictflow.common.v1.Channel;
import io.verdictflow.services.v1.CaseDeadline;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Set;

/** The dates that a law or a rule sets for a case. */
public record Deadlines(Set<Channel> channels, List<Deadline> all) {

    public enum Start { PAYMENT, COMPLAINT }

    /** Either a fixed time or a number of working days. */
    public record Deadline(String id, Start from, Duration time, int workingDays, String what, String source) {}

    private static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");

    List<CaseDeadline> after(Start from, Instant at, Channel channel) {
        return !channels.contains(channel) ? List.of() : all.stream().filter(d -> d.from == from).map(d -> {
            Instant due = d.workingDays > 0 ? addWorkingDays(at, d.workingDays) : at.plus(d.time);
            return CaseDeadline.newBuilder().setId(d.id).setWhat(d.what).setSource(d.source).setDueAt(Timestamp.newBuilder().setSeconds(due.getEpochSecond())).build();
        }).toList();
    }

    public static Instant addWorkingDays(Instant from, int days) {
        ZonedDateTime t = from.atZone(LAGOS);
        for (int left = days; left > 0; ) {
            t = t.plusDays(1);
            if (t.getDayOfWeek() != DayOfWeek.SATURDAY && t.getDayOfWeek() != DayOfWeek.SUNDAY) {
                left--;
            }
        }
        return t.toInstant();
    }
}
