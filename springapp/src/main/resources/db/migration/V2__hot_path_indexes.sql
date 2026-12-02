-- Phase 23-B: versioned migration for the hot-path indexes that previously
-- existed only as JPA @Index hints (created by Hibernate when ddl-auto=update
-- ran in the dev/docker profiles). Production runs ddl-auto=validate and never
-- creates schema, so without this migration a production database would serve
-- order analytics and payment lookups without those indexes.
--
-- Every statement is idempotent: MySQL 8 has no CREATE INDEX IF NOT EXISTS, so
-- the index is created only when information_schema reports it as absent (for
-- example when Hibernate already created it on a demo database).
-- No table, row or column is modified or removed.

-- orders(user_id): owner-scoped order history (findByUserIdWithItems).
SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orders'
                   AND index_name = 'idx_orders_user_id');
SET @ddl := IF(@has_idx = 0, 'CREATE INDEX idx_orders_user_id ON orders (user_id)', 'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- orders(customer_email): customer history / analytics by e-mail.
SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orders'
                   AND index_name = 'idx_orders_customer_email');
SET @ddl := IF(@has_idx = 0, 'CREATE INDEX idx_orders_customer_email ON orders (customer_email)', 'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- orders(order_date): every dashboard range query and the paged ORDER BY.
SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orders'
                   AND index_name = 'idx_orders_order_date');
SET @ddl := IF(@has_idx = 0, 'CREATE INDEX idx_orders_order_date ON orders (order_date)', 'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- orders(status): status filters and the KPI aggregate.
SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'orders'
                   AND index_name = 'idx_orders_status');
SET @ddl := IF(@has_idx = 0, 'CREATE INDEX idx_orders_status ON orders (status)', 'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- payments(order_id): payment + invoice lookups per order.
SET @has_idx := (SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'payments'
                   AND index_name = 'idx_payments_order_id');
SET @ddl := IF(@has_idx = 0, 'CREATE INDEX idx_payments_order_id ON payments (order_id)', 'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
