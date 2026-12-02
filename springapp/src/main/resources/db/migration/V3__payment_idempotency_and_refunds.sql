-- Phase 23-D: payment idempotency + refund bookkeeping.
--
-- idempotency_key lets a client retry a payment request safely: the same key
-- and order returns the payment already recorded instead of charging twice.
-- MySQL permits multiple NULLs in a unique index, so payments created without
-- a key keep working exactly as before.
--
-- refunded_amount is an exact DECIMAL (unlike the legacy double `amount`
-- column) so partial refund arithmetic never accumulates binary rounding
-- error. It defaults to 0.00 and is only ever increased by an ADMIN refund.
--
-- Idempotent by construction: each column/index is added only when
-- information_schema reports it missing (a demo database may already have the
-- columns because Hibernate ran with ddl-auto=update). Nothing is dropped.

SET @has_col := (SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'payments'
                   AND column_name = 'idempotency_key');
SET @ddl := IF(@has_col = 0,
    'ALTER TABLE payments ADD COLUMN idempotency_key varchar(128) NULL',
    'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_col := (SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'payments'
                   AND column_name = 'refunded_amount');
SET @ddl := IF(@has_col = 0,
    'ALTER TABLE payments ADD COLUMN refunded_amount decimal(12,2) NOT NULL DEFAULT 0.00',
    'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'payments'
                   AND index_name = 'uk_payments_idempotency_key');
SET @ddl := IF(@has_idx = 0,
    'CREATE UNIQUE INDEX uk_payments_idempotency_key ON payments (idempotency_key)',
    'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
