CREATE TABLE purchase_orders (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    branch_id UUID NOT NULL,
    order_number VARCHAR(20) NOT NULL,
    supplier_name VARCHAR(160) NOT NULL,
    status VARCHAR(24) NOT NULL,
    idempotency_key VARCHAR(120) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    created_by UUID NOT NULL REFERENCES staff_users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_purchase_orders_status
        CHECK (status IN ('OPEN', 'PARTIALLY_RECEIVED', 'RECEIVED')),
    CONSTRAINT uq_purchase_orders_tenant_idempotency UNIQUE (tenant_id, idempotency_key),
    CONSTRAINT uq_purchase_orders_tenant_number UNIQUE (tenant_id, order_number),
    CONSTRAINT uq_purchase_orders_tenant_id UNIQUE (tenant_id, id),
    CONSTRAINT uq_purchase_orders_tenant_branch_id UNIQUE (tenant_id, branch_id, id),
    CONSTRAINT fk_purchase_orders_branch
        FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, id)
);

CREATE INDEX ix_purchase_orders_branch_created
    ON purchase_orders (tenant_id, branch_id, created_at DESC);

CREATE TABLE purchase_order_lines (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL,
    order_id UUID NOT NULL,
    product_id UUID NOT NULL,
    product_name VARCHAR(160) NOT NULL,
    sku VARCHAR(80) NOT NULL,
    stock_unit VARCHAR(32) NOT NULL,
    ordered_quantity NUMERIC(18, 6) NOT NULL,
    received_quantity NUMERIC(18, 6) NOT NULL DEFAULT 0,
    expected_unit_cost_cents BIGINT,
    CONSTRAINT ck_purchase_order_lines_quantity CHECK (
        ordered_quantity > 0 AND received_quantity >= 0 AND received_quantity <= ordered_quantity
    ),
    CONSTRAINT ck_purchase_order_lines_cost
        CHECK (expected_unit_cost_cents IS NULL OR expected_unit_cost_cents >= 0),
    CONSTRAINT uq_purchase_order_lines_tenant_id UNIQUE (tenant_id, id),
    CONSTRAINT uq_purchase_order_lines_order_product UNIQUE (tenant_id, order_id, product_id),
    CONSTRAINT fk_purchase_order_lines_order
        FOREIGN KEY (tenant_id, order_id) REFERENCES purchase_orders (tenant_id, id),
    CONSTRAINT fk_purchase_order_lines_product
        FOREIGN KEY (tenant_id, product_id) REFERENCES products (tenant_id, id)
);

ALTER TABLE deliveries
    ADD COLUMN purchase_order_id UUID,
    ADD CONSTRAINT fk_deliveries_purchase_order
        FOREIGN KEY (tenant_id, branch_id, purchase_order_id)
        REFERENCES purchase_orders (tenant_id, branch_id, id);

ALTER TABLE delivery_lines
    ADD COLUMN purchase_order_line_id UUID,
    ADD CONSTRAINT fk_delivery_lines_purchase_order_line
        FOREIGN KEY (tenant_id, purchase_order_line_id)
        REFERENCES purchase_order_lines (tenant_id, id);
