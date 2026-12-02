package com.examly.springapp.config;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Phase 23-B: guards the versioned Flyway migrations.
 *
 * <p>These files run against a real MySQL database, which this project must
 * never touch from a test. What CAN be checked cheaply is that the migrations
 * are present and that no data-destroying statement slipped into them.
 */
public class MigrationSafetyTest {

    private static final List<String> MIGRATIONS = List.of(
            "db/migration/V1__baseline_schema.sql",
            "db/migration/V2__hot_path_indexes.sql",
            "db/migration/V3__payment_idempotency_and_refunds.sql");

    private static final List<String> FORBIDDEN = List.of(
            "drop table", "truncate", "delete from", "drop database", "drop column");

    @Test
    void everyMigrationsIsPackaged() {
        for (String path : MIGRATIONS) {
            assertTrue(new ClassPathResource(path).exists(), path + " must be packaged");
        }
    }

    @Test
    void migrationsContainNoDestructiveStatements() throws IOException {
        for (String path : MIGRATIONS) {
            String sql = new String(new ClassPathResource(path).getInputStream().readAllBytes(),
                    StandardCharsets.UTF_8).toLowerCase(Locale.ROOT);
            for (String forbidden : FORBIDDEN) {
                assertFalse(sql.contains(forbidden),
                        path + " must not contain '" + forbidden + "'");
            }
        }
    }

    @Test
    void v3AddsRefundAndIdempotencyColumns() throws IOException {
        String sql = new String(new ClassPathResource(
                "db/migration/V3__payment_idempotency_and_refunds.sql")
                .getInputStream().readAllBytes(), StandardCharsets.UTF_8)
                .toLowerCase(Locale.ROOT);

        assertTrue(sql.contains("idempotency_key"));
        assertTrue(sql.contains("refunded_amount"));
        assertTrue(sql.contains("decimal(12,2)"), "refunded amounts must be exact decimals");
    }
}
