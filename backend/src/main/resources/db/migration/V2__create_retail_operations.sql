ALTER TABLE branches
    ADD CONSTRAINT uq_branches_tenant_id UNIQUE (tenant_id, id),
    ADD COLUMN tax_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN tax_rate NUMERIC(8, 6),
    ADD CONSTRAINT ck_branches_tax_rate CHECK (tax_rate IS NULL OR tax_rate BETWEEN 0 AND 1);

ALTER TABLE products
    ADD CONSTRAINT uq_products_tenant_id UNIQUE (tenant_id, id),
    ADD COLUMN selling_to_stock_factor NUMERIC(18, 6),
    ADD COLUMN quantity_precision SMALLINT NOT NULL DEFAULT 3,
    ADD COLUMN tax_category VARCHAR(40),
    ADD COLUMN reorder_level NUMERIC(18, 6),
    ADD CONSTRAINT ck_products_quantity_precision CHECK (quantity_precision BETWEEN 0 AND 6),
    ADD CONSTRAINT ck_products_conversion_positive
        CHECK (selling_to_stock_factor IS NULL OR selling_to_stock_factor > 0),
    ADD CONSTRAINT ck_products_reorder_nonnegative
        CHECK (reorder_level IS NULL OR reorder_level >= 0);

CREATE TABLE branch_memberships (
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    user_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, branch_id, user_id),
    CONSTRAINT fk_branch_membership_tenant_user
        FOREIGN KEY (tenant_id, user_id)
        REFERENCES tenant_memberships (tenant_id, user_id),
    CONSTRAINT fk_branch_membership_tenant_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id)
);

CREATE UNIQUE INDEX uq_products_tenant_sku_casefold
    ON products (tenant_id, lower(sku));

CREATE TABLE registers (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_registers_tenant_branch_name UNIQUE (tenant_id, branch_id, name),
    CONSTRAINT uq_registers_tenant_branch_id UNIQUE (tenant_id, branch_id, id),
    CONSTRAINT fk_registers_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id)
);

CREATE TABLE register_shifts (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    register_id UUID NOT NULL,
    cashier_id UUID NOT NULL REFERENCES staff_users (id),
    status VARCHAR(16) NOT NULL,
    opening_cash_cents BIGINT NOT NULL,
    expected_cash_cents BIGINT,
    counted_cash_cents BIGINT,
    variance_cents BIGINT,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMPTZ,
    close_note VARCHAR(500),
    CONSTRAINT ck_register_shifts_status CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT ck_register_shifts_opening_nonnegative CHECK (opening_cash_cents >= 0),
    CONSTRAINT ck_register_shifts_close_values CHECK (
        (status = 'OPEN' AND closed_at IS NULL AND counted_cash_cents IS NULL)
        OR
        (status = 'CLOSED' AND closed_at IS NOT NULL AND counted_cash_cents IS NOT NULL)
    ),
    CONSTRAINT uq_shifts_tenant_branch_id UNIQUE (tenant_id, branch_id, id),
    CONSTRAINT fk_shifts_register
        FOREIGN KEY (tenant_id, branch_id, register_id)
        REFERENCES registers (tenant_id, branch_id, id),
    CONSTRAINT fk_shifts_cashier_branch
        FOREIGN KEY (tenant_id, branch_id, cashier_id)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

CREATE UNIQUE INDEX uq_register_shifts_one_open
    ON register_shifts (tenant_id, branch_id, register_id)
    WHERE status = 'OPEN';

CREATE TABLE stock_balances (
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    product_id UUID NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (tenant_id, branch_id, product_id),
    CONSTRAINT ck_stock_balances_nonnegative CHECK (quantity >= 0),
    CONSTRAINT fk_stock_balances_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_stock_balances_product
        FOREIGN KEY (tenant_id, product_id)
        REFERENCES products (tenant_id, id)
);

INSERT INTO stock_balances (tenant_id, branch_id, product_id)
SELECT b.tenant_id, b.id, p.id
FROM branches b
JOIN products p ON p.tenant_id = b.tenant_id;

CREATE TABLE sales (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    register_id UUID NOT NULL,
    shift_id UUID NOT NULL,
    cashier_id UUID NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'COMPLETED',
    currency CHAR(3) NOT NULL,
    subtotal_cents BIGINT NOT NULL,
    tax_cents BIGINT NOT NULL DEFAULT 0,
    total_cents BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_sales_tenant_id UNIQUE (tenant_id, id),
    CONSTRAINT uq_sales_tenant_idempotency UNIQUE (tenant_id, idempotency_key),
    CONSTRAINT ck_sales_status CHECK (status IN ('COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED')),
    CONSTRAINT ck_sales_amounts_nonnegative CHECK (
        subtotal_cents >= 0 AND tax_cents >= 0 AND total_cents = subtotal_cents + tax_cents
    ),
    CONSTRAINT fk_sales_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_sales_register
        FOREIGN KEY (tenant_id, branch_id, register_id)
        REFERENCES registers (tenant_id, branch_id, id),
    CONSTRAINT fk_sales_shift
        FOREIGN KEY (tenant_id, branch_id, shift_id)
        REFERENCES register_shifts (tenant_id, branch_id, id),
    CONSTRAINT fk_sales_cashier_branch
        FOREIGN KEY (tenant_id, branch_id, cashier_id)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

CREATE INDEX ix_sales_tenant_branch_created
    ON sales (tenant_id, branch_id, created_at DESC);

CREATE TABLE sale_lines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    sale_id UUID NOT NULL,
    product_id UUID NOT NULL,
    product_name VARCHAR(160) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    selling_unit VARCHAR(32) NOT NULL,
    stock_quantity NUMERIC(18, 6) NOT NULL,
    stock_unit VARCHAR(32) NOT NULL,
    quantity_precision SMALLINT NOT NULL,
    unit_price_cents BIGINT NOT NULL,
    line_total_cents BIGINT NOT NULL,
    returned_quantity NUMERIC(18, 6) NOT NULL DEFAULT 0,
    CONSTRAINT ck_sale_lines_quantities CHECK (
        quantity > 0 AND stock_quantity > 0 AND returned_quantity >= 0 AND returned_quantity <= quantity
    ),
    CONSTRAINT ck_sale_lines_precision CHECK (quantity_precision BETWEEN 0 AND 6),
    CONSTRAINT ck_sale_lines_amounts CHECK (unit_price_cents >= 0 AND line_total_cents >= 0),
    CONSTRAINT fk_sale_lines_sale
        FOREIGN KEY (tenant_id, sale_id)
        REFERENCES sales (tenant_id, id),
    CONSTRAINT fk_sale_lines_product
        FOREIGN KEY (tenant_id, product_id)
        REFERENCES products (tenant_id, id)
);

ALTER TABLE sale_lines
    ADD CONSTRAINT uq_sale_lines_tenant_id UNIQUE (tenant_id, id);

CREATE INDEX ix_sale_lines_tenant_sale ON sale_lines (tenant_id, sale_id);

CREATE TABLE tenders (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    sale_id UUID NOT NULL,
    method VARCHAR(16) NOT NULL,
    status VARCHAR(16) NOT NULL,
    amount_cents BIGINT NOT NULL,
    received_cents BIGINT NOT NULL,
    change_cents BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_tenders_cash_only CHECK (method = 'CASH'),
    CONSTRAINT ck_tenders_status CHECK (status = 'COMPLETED'),
    CONSTRAINT ck_tenders_amounts CHECK (
        amount_cents >= 0 AND received_cents >= amount_cents AND change_cents = received_cents - amount_cents
    ),
    CONSTRAINT fk_tenders_sale
        FOREIGN KEY (tenant_id, sale_id)
        REFERENCES sales (tenant_id, id)
);

CREATE TABLE stock_movements (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    product_id UUID NOT NULL,
    actor_id UUID NOT NULL,
    movement_type VARCHAR(32) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    quantity_delta NUMERIC(18, 6) NOT NULL,
    unit VARCHAR(32) NOT NULL,
    source_type VARCHAR(32) NOT NULL,
    source_id UUID,
    reason VARCHAR(240),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_stock_movement_type CHECK (movement_type IN (
        'OPENING', 'RECEIPT', 'SALE', 'RETURN_SELLABLE', 'RETURN_QUARANTINE',
        'RETURN_SUPPLIER', 'RETURN_WRITE_OFF', 'COUNT_ADJUSTMENT', 'WASTE'
    )),
    CONSTRAINT ck_stock_movement_source CHECK (source_type IN (
        'OPENING', 'DELIVERY', 'SALE', 'RETURN', 'COUNT', 'WASTE'
    )),
    CONSTRAINT ck_stock_movement_quantity CHECK (quantity >= 0),
    CONSTRAINT fk_stock_movements_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_stock_movements_product
        FOREIGN KEY (tenant_id, product_id)
        REFERENCES products (tenant_id, id),
    CONSTRAINT fk_stock_movements_actor_branch
        FOREIGN KEY (tenant_id, branch_id, actor_id)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

CREATE INDEX ix_stock_movements_tenant_branch_created
    ON stock_movements (tenant_id, branch_id, created_at DESC);

CREATE TABLE deliveries (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    supplier_name VARCHAR(160) NOT NULL,
    reference VARCHAR(120) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    received_by UUID NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_deliveries_tenant_id UNIQUE (tenant_id, id),
    CONSTRAINT uq_deliveries_tenant_reference UNIQUE (tenant_id, branch_id, reference),
    CONSTRAINT uq_deliveries_tenant_idempotency UNIQUE (tenant_id, idempotency_key),
    CONSTRAINT fk_deliveries_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_deliveries_actor_branch
        FOREIGN KEY (tenant_id, branch_id, received_by)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

CREATE TABLE delivery_lines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    delivery_id UUID NOT NULL,
    product_id UUID NOT NULL,
    product_name VARCHAR(160) NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    unit VARCHAR(32) NOT NULL,
    unit_cost_cents BIGINT NOT NULL,
    line_cost_cents BIGINT NOT NULL,
    CONSTRAINT ck_delivery_lines_values CHECK (
        quantity > 0 AND unit_cost_cents >= 0 AND line_cost_cents >= 0
    ),
    CONSTRAINT fk_delivery_lines_delivery
        FOREIGN KEY (tenant_id, delivery_id)
        REFERENCES deliveries (tenant_id, id),
    CONSTRAINT fk_delivery_lines_product
        FOREIGN KEY (tenant_id, product_id)
        REFERENCES products (tenant_id, id)
);

CREATE TABLE returns (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    sale_id UUID NOT NULL,
    processor_id UUID NOT NULL,
    processor_shift_id UUID NOT NULL,
    processor_register_id UUID NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    reason VARCHAR(240) NOT NULL,
    refund_cents BIGINT NOT NULL,
    currency CHAR(3) NOT NULL,
    settlement_method VARCHAR(16) NOT NULL,
    settlement_status VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_returns_refund_nonnegative CHECK (refund_cents >= 0),
    CONSTRAINT uq_returns_tenant_idempotency UNIQUE (tenant_id, idempotency_key),
    CONSTRAINT ck_returns_cash_settlement CHECK (
        settlement_method = 'CASH' AND settlement_status = 'RECORDED'
    ),
    CONSTRAINT fk_returns_sale
        FOREIGN KEY (tenant_id, sale_id)
        REFERENCES sales (tenant_id, id),
    CONSTRAINT fk_returns_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_returns_shift
        FOREIGN KEY (tenant_id, branch_id, processor_shift_id)
        REFERENCES register_shifts (tenant_id, branch_id, id),
    CONSTRAINT fk_returns_register
        FOREIGN KEY (tenant_id, branch_id, processor_register_id)
        REFERENCES registers (tenant_id, branch_id, id),
    CONSTRAINT fk_returns_processor_branch
        FOREIGN KEY (tenant_id, branch_id, processor_id)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

ALTER TABLE returns
    ADD CONSTRAINT uq_returns_tenant_id UNIQUE (tenant_id, id);

CREATE INDEX ix_returns_tenant_sale ON returns (tenant_id, sale_id);

CREATE TABLE return_lines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    return_id UUID NOT NULL,
    sale_line_id UUID NOT NULL,
    quantity NUMERIC(18, 6) NOT NULL,
    refund_cents BIGINT NOT NULL,
    disposition VARCHAR(24) NOT NULL,
    condition VARCHAR(24) NOT NULL,
    CONSTRAINT ck_return_lines_quantity CHECK (quantity > 0),
    CONSTRAINT ck_return_lines_refund CHECK (refund_cents >= 0),
    CONSTRAINT ck_return_lines_disposition CHECK (disposition IN (
        'SELLABLE', 'QUARANTINE', 'SUPPLIER_RETURN', 'WRITE_OFF'
    )),
    CONSTRAINT ck_return_lines_condition CHECK (condition IN (
        'SEALED', 'GOOD', 'DAMAGED', 'EXPIRED', 'UNKNOWN'
    )),
    CONSTRAINT fk_return_lines_return
        FOREIGN KEY (tenant_id, return_id)
        REFERENCES returns (tenant_id, id),
    CONSTRAINT fk_return_lines_sale_line
        FOREIGN KEY (tenant_id, sale_line_id)
        REFERENCES sale_lines (tenant_id, id)
);

CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID,
    actor_id UUID NOT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id UUID NOT NULL,
    details VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_events_tenant_branch
        FOREIGN KEY (tenant_id, branch_id)
        REFERENCES branches (tenant_id, id),
    CONSTRAINT fk_audit_events_actor_tenant
        FOREIGN KEY (tenant_id, actor_id)
        REFERENCES tenant_memberships (tenant_id, user_id),
    CONSTRAINT fk_audit_events_actor_branch
        FOREIGN KEY (tenant_id, branch_id, actor_id)
        REFERENCES branch_memberships (tenant_id, branch_id, user_id)
);

CREATE INDEX ix_audit_events_tenant_created
    ON audit_events (tenant_id, created_at DESC);
