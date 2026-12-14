ALTER TABLE stock_movements
    ADD COLUMN idempotency_key VARCHAR(120),
    ADD COLUMN request_hash CHAR(64),
    ADD CONSTRAINT ck_stock_movement_idempotency_pair CHECK (
        (idempotency_key IS NULL AND request_hash IS NULL)
        OR (idempotency_key IS NOT NULL AND request_hash IS NOT NULL)
    );

CREATE UNIQUE INDEX uq_stock_movements_tenant_idempotency
    ON stock_movements (tenant_id, idempotency_key);
