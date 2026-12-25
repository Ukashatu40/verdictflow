package io.verdictflow.console.adapter.out.postgres;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;

/** Short statements on the one database of the console. */
public final class Database {

    @FunctionalInterface
    interface Row<T> {
        T read(ResultSet r) throws SQLException, com.google.protobuf.InvalidProtocolBufferException;
    }

    private final DataSource source;

    public Database(DataSource source) {
        this.source = source;
    }

    int change(String sql, Object... values) {
        try (Connection c = source.getConnection(); PreparedStatement s = prepare(c, sql, values)) {
            return s.executeUpdate();
        } catch (SQLException e) {
            throw new IllegalStateException("the database refused a change", e);
        }
    }

    <T> List<T> read(Row<T> row, String sql, Object... values) {
        try (Connection c = source.getConnection(); PreparedStatement s = prepare(c, sql, values); ResultSet r = s.executeQuery()) {
            List<T> all = new ArrayList<>();
            while (r.next()) {
                all.add(row.read(r));
            }
            return all;
        } catch (SQLException | com.google.protobuf.InvalidProtocolBufferException e) {
            throw new IllegalStateException("the database did not answer", e);
        }
    }

    /** Everything older than this goes. The demo keeps one day. */
    public void forgetBefore(Instant oldest) {
        change("DELETE FROM review_case WHERE created_at < ?", oldest);
        change("DELETE FROM decision WHERE decided_at < ?", oldest);
    }

    private static PreparedStatement prepare(Connection c, String sql, Object... values) throws SQLException {
        PreparedStatement s = c.prepareStatement(sql);
        for (int i = 0; i < values.length; i++) {
            s.setObject(i + 1, values[i] instanceof Instant t ? java.sql.Timestamp.from(t) : values[i]);
        }
        return s;
    }
}
