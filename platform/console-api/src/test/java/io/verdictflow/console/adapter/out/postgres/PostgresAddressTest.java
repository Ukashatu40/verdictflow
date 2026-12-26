package io.verdictflow.console.adapter.out.postgres;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;

class PostgresAddressTest {

    @Test
    void theAddressOfAHostingCompanyBecomesAVerifiedConnection() {
        PostgresAddress a = PostgresAddress.of("postgresql://owner:a%40b+c@db.example.test/console?sslmode=require&channel_binding=require", "ignored", "ignored");
        assertThat(a.jdbcUrl()).isEqualTo("jdbc:postgresql://db.example.test/console?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory");
        assertThat(a.user()).isEqualTo("owner");
        assertThat(a.password()).isEqualTo("a@b+c");
        assertThat(a.toString()).doesNotContain("a@b+c");
    }

    @Test
    void aJdbcAddressStaysAsItIs() {
        assertThat(PostgresAddress.of("jdbc:postgresql://localhost:5432/console", "console", "x")).isEqualTo(new PostgresAddress("jdbc:postgresql://localhost:5432/console", "console", "x"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"postgresql://owner:topsecret@", "postgresql://db.example.test/console", "postgresql://owner:topsecret@db.example.test", "postgresql://owner:top secret@db.example.test/console"})
    void aBrokenAddressStopsTheStartWithoutShowingThePassword(String address) {
        assertThatThrownBy(() -> PostgresAddress.of(address, "", "")).isInstanceOf(IllegalArgumentException.class).hasNoCause().hasMessageNotContaining("secret");
    }
}
