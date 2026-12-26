package io.verdictflow.console.adapter.out.postgres;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/** Where the database is and who asks. */
public record PostgresAddress(String jdbcUrl, String user, String password) {

    /** The certificate must be real and belong to the host. The certificates of Java are used: a small image has no others. */
    private static final String VERIFIED = "?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory";

    /**
     * Takes a JDBC address with user and password beside it, or the single address that hosting companies show:
     * {@code postgresql://user:password@host/database?...}. Such a database is on the internet, so its address always means
     * a verified, encrypted connection, whatever its options say.
     */
    public static PostgresAddress of(String address, String user, String password) {
        if (!address.startsWith("postgresql://") && !address.startsWith("postgres://")) {
            return new PostgresAddress(address, user, password);
        }
        URI uri = parsed(address.strip());
        String[] who = uri.getRawUserInfo() == null ? new String[0] : uri.getRawUserInfo().split(":", 2);
        if (who.length != 2 || uri.getHost() == null || uri.getPath().length() < 2) {
            throw new IllegalArgumentException("the address of the database needs a user, a password, a host and a name");
        }
        String port = uri.getPort() < 0 ? "" : ":" + uri.getPort();
        return new PostgresAddress("jdbc:postgresql://" + uri.getHost() + port + uri.getRawPath() + VERIFIED, decoded(who[0]), decoded(who[1]));
    }

    /** The message of the original exception contains the password, so it goes no further. */
    private static URI parsed(String address) {
        try {
            return URI.create(address);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("the address of the database cannot be read");
        }
    }

    private static String decoded(String text) {
        return URLDecoder.decode(text.replace("+", "%2B"), StandardCharsets.UTF_8);
    }

    /** Never the password: records print all their parts otherwise. */
    @Override
    public String toString() {
        return jdbcUrl + " as " + user;
    }
}
