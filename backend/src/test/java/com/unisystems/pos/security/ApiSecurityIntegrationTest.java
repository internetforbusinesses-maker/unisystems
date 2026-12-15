package com.unisystems.pos.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.unisystems.pos.catalog.ProductEntity;
import com.unisystems.pos.catalog.ProductRepository;
import com.unisystems.pos.tenant.TenantEntity;
import com.unisystems.pos.tenant.TenantMembershipEntity;
import com.unisystems.pos.tenant.TenantMembershipRepository;
import com.unisystems.pos.tenant.TenantRepository;
import com.unisystems.pos.tenant.TenantRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.jdbc.core.JdbcTemplate;
import org.junit.jupiter.api.BeforeEach;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:pos-api-test;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false",
        "unisystems.jwt.secret=integration-test-signing-key-with-at-least-32-bytes",
        "unisystems.jwt.issuer=unisystems-test"
})
@AutoConfigureMockMvc
class ApiSecurityIntegrationTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TenantRepository tenantRepository;

    @Autowired
    private StaffUserRepository staffUserRepository;

    @Autowired
    private TenantMembershipRepository membershipRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void createStockBalanceTableForCatalogTests() {
        jdbcTemplate.execute("ALTER TABLE branches ADD COLUMN IF NOT EXISTS tax_enabled BOOLEAN DEFAULT FALSE");
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS stock_balances (
                    tenant_id UUID NOT NULL,
                    branch_id UUID NOT NULL,
                    product_id UUID NOT NULL,
                    quantity NUMERIC(18, 6) NOT NULL DEFAULT 0,
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (tenant_id, branch_id, product_id)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS branch_memberships (
                    tenant_id UUID NOT NULL, branch_id UUID NOT NULL, user_id UUID NOT NULL,
                    PRIMARY KEY (tenant_id, branch_id, user_id)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS registers (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL,
                    name VARCHAR(120) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS register_shifts (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL,
                    register_id UUID NOT NULL, cashier_id UUID NOT NULL, status VARCHAR(16) NOT NULL,
                    opening_cash_cents BIGINT NOT NULL, expected_cash_cents BIGINT,
                    counted_cash_cents BIGINT, variance_cents BIGINT,
                    opened_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    closed_at TIMESTAMP WITH TIME ZONE, close_note VARCHAR(500)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS sales (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL,
                    register_id UUID NOT NULL, shift_id UUID NOT NULL, cashier_id UUID NOT NULL,
                    idempotency_key VARCHAR(120) NOT NULL, request_hash CHAR(64) NOT NULL,
                    status VARCHAR(16) NOT NULL, currency CHAR(3) NOT NULL,
                    subtotal_cents BIGINT NOT NULL, tax_cents BIGINT NOT NULL, total_cents BIGINT NOT NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT uq_test_sales_idempotency UNIQUE (tenant_id, idempotency_key)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS sale_lines (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, sale_id UUID NOT NULL, product_id UUID NOT NULL,
                    product_name VARCHAR(160) NOT NULL, sku VARCHAR(80) NOT NULL, quantity NUMERIC(18,6) NOT NULL,
                    selling_unit VARCHAR(32) NOT NULL, stock_quantity NUMERIC(18,6) NOT NULL,
                    stock_unit VARCHAR(32) NOT NULL, quantity_precision SMALLINT NOT NULL,
                    unit_price_cents BIGINT NOT NULL, line_total_cents BIGINT NOT NULL,
                    returned_quantity NUMERIC(18,6) NOT NULL DEFAULT 0
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS tenders (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, sale_id UUID NOT NULL, method VARCHAR(16) NOT NULL,
                    status VARCHAR(16) NOT NULL, amount_cents BIGINT NOT NULL, received_cents BIGINT NOT NULL,
                    change_cents BIGINT NOT NULL, created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS stock_movements (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL, product_id UUID NOT NULL,
                    actor_id UUID NOT NULL, movement_type VARCHAR(32) NOT NULL, quantity NUMERIC(18,6) NOT NULL,
                    quantity_delta NUMERIC(18,6) NOT NULL, unit VARCHAR(32) NOT NULL, source_type VARCHAR(32) NOT NULL,
                    source_id UUID, reason VARCHAR(240), idempotency_key VARCHAR(120), request_hash CHAR(64),
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT uq_test_stock_movements_idempotency UNIQUE (tenant_id, idempotency_key)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS deliveries (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL,
                    supplier_name VARCHAR(160) NOT NULL, reference VARCHAR(120) NOT NULL,
                    idempotency_key VARCHAR(120) NOT NULL, request_hash CHAR(64) NOT NULL, received_by UUID NOT NULL,
                    purchase_order_id UUID,
                    received_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS delivery_lines (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, delivery_id UUID NOT NULL, product_id UUID NOT NULL,
                    product_name VARCHAR(160) NOT NULL, quantity NUMERIC(18,6) NOT NULL, unit VARCHAR(32) NOT NULL,
                    unit_cost_cents BIGINT NOT NULL, line_cost_cents BIGINT NOT NULL, purchase_order_line_id UUID
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS purchase_orders (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL,
                    order_number VARCHAR(20) NOT NULL, supplier_name VARCHAR(160) NOT NULL,
                    status VARCHAR(24) NOT NULL, idempotency_key VARCHAR(120) NOT NULL,
                    request_hash CHAR(64) NOT NULL, created_by UUID NOT NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT uq_test_purchase_order_idempotency UNIQUE (tenant_id, idempotency_key)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS purchase_order_lines (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, order_id UUID NOT NULL, product_id UUID NOT NULL,
                    product_name VARCHAR(160) NOT NULL, sku VARCHAR(80) NOT NULL, stock_unit VARCHAR(32) NOT NULL,
                    ordered_quantity NUMERIC(18,6) NOT NULL, received_quantity NUMERIC(18,6) NOT NULL DEFAULT 0,
                    expected_unit_cost_cents BIGINT
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS returns (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID NOT NULL, sale_id UUID NOT NULL,
                    processor_id UUID NOT NULL, processor_shift_id UUID NOT NULL, processor_register_id UUID NOT NULL,
                    idempotency_key VARCHAR(120) NOT NULL, request_hash CHAR(64) NOT NULL, reason VARCHAR(240) NOT NULL,
                    refund_cents BIGINT NOT NULL, currency CHAR(3) NOT NULL, settlement_method VARCHAR(16) NOT NULL,
                    settlement_status VARCHAR(16) NOT NULL,
                    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT uq_test_returns_idempotency UNIQUE (tenant_id, idempotency_key)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS return_lines (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, return_id UUID NOT NULL, sale_line_id UUID NOT NULL,
                    quantity NUMERIC(18,6) NOT NULL, refund_cents BIGINT NOT NULL, disposition VARCHAR(24) NOT NULL,
                    condition VARCHAR(24) NOT NULL
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS audit_events (
                    id UUID PRIMARY KEY, tenant_id UUID NOT NULL, branch_id UUID, actor_id UUID NOT NULL,
                    action VARCHAR(64) NOT NULL, entity_type VARCHAR(48) NOT NULL, entity_id UUID NOT NULL,
                    details VARCHAR(1000), created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """);
    }

    @Test
    void bearerTokenScopesCatalogAndEnforcesCashierRole() throws Exception {
        UUID tenantAId = UUID.randomUUID();
        UUID tenantBId = UUID.randomUUID();
        TenantEntity tenantA = tenantRepository.save(new TenantEntity(tenantAId, "Retailer A", "retailer-a"));
        TenantEntity tenantB = tenantRepository.save(new TenantEntity(tenantBId, "Retailer B", "retailer-b"));
        StaffUserEntity cashier = staffUserRepository.save(new StaffUserEntity(
                UUID.randomUUID(),
                "cashier@example.test",
                "Till cashier",
                passwordEncoder.encode("test-password-123")
        ));
        StaffUserEntity administrator = staffUserRepository.save(new StaffUserEntity(
                UUID.randomUUID(),
                "admin@example.test",
                "Tenant administrator",
                passwordEncoder.encode("admin-password-123")
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(),
                tenantA.getId(),
                cashier.getId(),
                TenantRole.CASHIER
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(),
                tenantA.getId(),
                administrator.getId(),
                TenantRole.ADMIN
        ));
        productRepository.save(new ProductEntity(
                UUID.randomUUID(), tenantA.getId(), "Tenant A apple", "A-1", null,
                "Fruit", "each", "each", 125
        ));
        productRepository.save(new ProductEntity(
                UUID.randomUUID(), tenantB.getId(), "Tenant B apple", "B-1", null,
                "Fruit", "each", "each", 135
        ));

        mockMvc.perform(get("/api/v1/products"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "cashier@example.test",
                                  "password": "incorrect-password",
                                  "tenantSlug": "retailer-a"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));

        MvcResult login = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "cashier@example.test",
                                  "password": "test-password-123",
                                  "tenantSlug": "retailer-a"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode response = objectMapper.readTree(login.getResponse().getContentAsString());
        String accessToken = response.get("accessToken").asText();

        mockMvc.perform(get("/api/v1/products")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Tenant A apple"));

        mockMvc.perform(post("/api/v1/products")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Unauthorized edit",
                                  "sku": "A-2",
                                  "sellingUnit": "each",
                                  "stockUnit": "each",
                                  "priceCents": 100
                                }
                                """))
                .andExpect(status().isForbidden());

        MvcResult adminLogin = mockMvc.perform(post("/api/v1/auth/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {
                                          "email": "admin@example.test",
                                          "password": "admin-password-123",
                                          "tenantSlug": "retailer-a"
                                        }
                                        """))
                .andExpect(status().isOk())
                .andReturn();
        String adminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .get("accessToken").asText();
        mockMvc.perform(post("/api/v1/products")
                                .header("Authorization", "Bearer " + adminToken)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {
                                          "name": "New tenant A product",
                                          "sku": "A-2",
                                          "sellingUnit": "each",
                                          "stockUnit": "each",
                                          "priceCents": 100
                                        }
                                        """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("New tenant A product"));

        mockMvc.perform(get("/api/v1/products")
                                .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenantSlug").value("retailer-a"))
                .andExpect(jsonPath("$.role").value("CASHIER"));
    }

    @Test
    void cashSaleIsAtomicIdempotentAndReturnAware() throws Exception {
        UUID tenantId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID cashierId = UUID.randomUUID();
        UUID managerId = UUID.randomUUID();
        UUID registerId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        TenantEntity tenant = tenantRepository.saveAndFlush(
                new TenantEntity(tenantId, "Retail Test", "retail-test-" + tenantId)
        );
        StaffUserEntity cashier = staffUserRepository.save(new StaffUserEntity(
                cashierId, "till-" + tenantId + "@example.test", "Till Cashier",
                passwordEncoder.encode("cashier-password-123")
        ));
        StaffUserEntity manager = staffUserRepository.save(new StaffUserEntity(
                managerId, "manager-" + tenantId + "@example.test", "Store Manager",
                passwordEncoder.encode("manager-password-123")
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(), tenant.getId(), cashier.getId(), TenantRole.CASHIER
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(), tenant.getId(), manager.getId(), TenantRole.MANAGER
        ));
        jdbcTemplate.update("""
                INSERT INTO branches (id, tenant_id, name, slug, timezone, currency, active, created_at, tax_enabled)
                VALUES (?, ?, 'Test Branch', 'test', 'Africa/Johannesburg', 'ZAR', TRUE, CURRENT_TIMESTAMP, FALSE)
                """, branchId, tenantId);
        jdbcTemplate.update("""
                INSERT INTO branch_memberships (tenant_id, branch_id, user_id) VALUES (?, ?, ?), (?, ?, ?)
                """, tenantId, branchId, cashierId, tenantId, branchId, managerId);
        jdbcTemplate.update("INSERT INTO registers (id, tenant_id, branch_id, name) VALUES (?, ?, ?, ?)",
                registerId, tenantId, branchId, "Till 1");
        productRepository.saveAndFlush(new ProductEntity(
                productId, tenantId, "Test Apple", "TEST-APPLE", "TEST-APPLE-BARCODE",
                "Fruit", "each", "each", 500
        ));
        jdbcTemplate.update("""
                INSERT INTO stock_balances (tenant_id, branch_id, product_id, quantity)
                VALUES (?, ?, ?, 2)
                """, tenantId, branchId, productId);

        String cashierToken = loginToken(
                "till-" + tenantId + "@example.test", "cashier-password-123", tenant.getSlug()
        );
        MvcResult shiftResult = mockMvc.perform(post("/api/v1/register-shifts")
                        .header("Authorization", "Bearer " + cashierToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "registerId": "%s",
                                  "openingCashCents": 1000
                                }
                                """.formatted(branchId, registerId)))
                .andExpect(status().isCreated())
                .andReturn();
        UUID shiftId = UUID.fromString(objectMapper.readTree(shiftResult.getResponse().getContentAsString())
                .get("id").asText());

        String saleRequest = """
                {
                  "branchId": "%s",
                  "registerId": "%s",
                  "shiftId": "%s",
                  "cashReceivedCents": 600,
                  "lines": [{"productId": "%s", "quantity": 1}]
                }
                """.formatted(branchId, registerId, shiftId, productId);
        String saleKey = "sale-" + UUID.randomUUID();
        MvcResult completedSale = mockMvc.perform(post("/api/v1/sales")
                        .header("Authorization", "Bearer " + cashierToken)
                        .header("Idempotency-Key", saleKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saleRequest))
                .andExpect(status().isCreated())
                .andReturn();
        String saleId = objectMapper.readTree(completedSale.getResponse().getContentAsString()).get("id").asText();
        UUID saleLineId = UUID.fromString(objectMapper.readTree(completedSale.getResponse().getContentAsString())
                .get("lines").get(0).get("id").asText());
        mockMvc.perform(post("/api/v1/sales")
                        .header("Authorization", "Bearer " + cashierToken)
                        .header("Idempotency-Key", saleKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(saleRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(saleId));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM sales WHERE id = ?", Integer.class, UUID.fromString(saleId)));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT quantity FROM stock_balances WHERE tenant_id = ? AND branch_id = ? AND product_id = ?",
                java.math.BigDecimal.class, tenantId, branchId, productId).intValue());

        mockMvc.perform(post("/api/v1/sales")
                        .header("Authorization", "Bearer " + cashierToken)
                        .header("Idempotency-Key", "insufficient-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "registerId": "%s",
                                  "shiftId": "%s",
                                  "cashReceivedCents": 2000,
                                  "lines": [{"productId": "%s", "quantity": 3}]
                                }
                                """.formatted(branchId, registerId, shiftId, productId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM sales WHERE tenant_id = ?", Integer.class, tenantId));

        String managerToken = loginToken(
                "manager-" + tenantId + "@example.test", "manager-password-123", tenant.getSlug()
        );
        mockMvc.perform(get("/api/v1/register-shifts/open?branchId=" + branchId)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].cashierId").value(cashierId.toString()))
                .andExpect(jsonPath("$[0].expectedCashCents").value(1500));
        mockMvc.perform(get("/api/v1/register-shifts/open?branchId=" + branchId)
                        .header("Authorization", "Bearer " + cashierToken))
                .andExpect(status().isForbidden());

        String stockKey = "stock-" + UUID.randomUUID();
        String stockRequest = """
                {
                  "branchId": "%s",
                  "productId": "%s",
                  "movementType": "WASTE",
                  "quantity": 1,
                  "unit": "each",
                  "reason": "Damaged item"
                }
                """.formatted(branchId, productId);
        mockMvc.perform(post("/api/v1/inventory/movements")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", stockKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stockRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.quantity").value(0));
        mockMvc.perform(post("/api/v1/inventory/movements")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", stockKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stockRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.quantity").value(0));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stock_movements WHERE tenant_id = ? AND idempotency_key = ?",
                Integer.class, tenantId, stockKey));
        mockMvc.perform(post("/api/v1/inventory/movements")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", stockKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stockRequest.replace("\"quantity\": 1", "\"quantity\": 0.5")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"));
        org.junit.jupiter.api.Assertions.assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT quantity FROM stock_balances WHERE tenant_id = ? AND branch_id = ? AND product_id = ?",
                java.math.BigDecimal.class, tenantId, branchId, productId).intValue());
        String returnKey = "return-" + UUID.randomUUID();
        String returnRequest = """
                {
                  "branchId": "%s",
                  "saleId": "%s",
                  "processorShiftId": "%s",
                  "reason": "Customer returned item",
                  "cashRefunded": true,
                  "lines": [{
                    "saleLineId": "%s",
                    "quantity": 1,
                    "disposition": "SELLABLE",
                    "condition": "GOOD"
                  }]
                }
                """.formatted(branchId, saleId, shiftId, saleLineId);
        MvcResult returned = mockMvc.perform(post("/api/v1/returns")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", returnKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(returnRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.refundCents").value(500))
                .andReturn();
        String returnId = objectMapper.readTree(returned.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/returns")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", returnKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(returnRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(returnId));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT quantity FROM stock_balances WHERE tenant_id = ? AND branch_id = ? AND product_id = ?",
                java.math.BigDecimal.class, tenantId, branchId, productId).intValue());
        mockMvc.perform(get("/api/v1/reports/sales?branchId=" + branchId)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.salesBeforeReturnsCents").value(500))
                .andExpect(jsonPath("$.returnsCents").value(500))
                .andExpect(jsonPath("$.netSalesCents").value(0))
                .andExpect(jsonPath("$.cashiers[0].cashierId").value(cashierId.toString()));

        mockMvc.perform(post("/api/v1/register-shifts/" + shiftId + "/close")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"countedCashCents": 1000, "note": "Reconciled after refund"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expectedCashCents").value(1000))
                .andExpect(jsonPath("$.varianceCents").value(0));
    }

    @Test
    void purchaseOrderPartialReceiptsAreAtomicIdempotentAndBranchScoped() throws Exception {
        UUID tenantId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID unassignedBranchId = UUID.randomUUID();
        UUID managerId = UUID.randomUUID();
        UUID cashierId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        TenantEntity tenant = tenantRepository.saveAndFlush(
                new TenantEntity(tenantId, "Ordering Test", "ordering-test-" + tenantId)
        );
        StaffUserEntity manager = staffUserRepository.save(new StaffUserEntity(
                managerId, "orders-" + tenantId + "@example.test", "Order Manager",
                passwordEncoder.encode("manager-password-123")
        ));
        StaffUserEntity cashier = staffUserRepository.save(new StaffUserEntity(
                cashierId, "order-cashier-" + tenantId + "@example.test", "Order Cashier",
                passwordEncoder.encode("cashier-password-123")
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(), tenant.getId(), manager.getId(), TenantRole.MANAGER
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(), tenant.getId(), cashier.getId(), TenantRole.CASHIER
        ));
        jdbcTemplate.update("""
                INSERT INTO branches (id, tenant_id, name, slug, timezone, currency, active, created_at, tax_enabled)
                VALUES (?, ?, 'Ordering Branch', 'orders', 'Africa/Johannesburg', 'ZAR', TRUE, CURRENT_TIMESTAMP, FALSE),
                       (?, ?, 'Unassigned Branch', 'unassigned', 'Africa/Johannesburg', 'ZAR', TRUE, CURRENT_TIMESTAMP, FALSE)
                """, branchId, tenantId, unassignedBranchId, tenantId);
        jdbcTemplate.update("""
                INSERT INTO branch_memberships (tenant_id, branch_id, user_id) VALUES (?, ?, ?), (?, ?, ?)
                """, tenantId, branchId, managerId, tenantId, branchId, cashierId);
        productRepository.saveAndFlush(new ProductEntity(
                productId, tenantId, "Order Test Apple", "ORDER-APPLE", null,
                "Fruit", "each", "each", 500
        ));
        jdbcTemplate.update("""
                INSERT INTO stock_balances (tenant_id, branch_id, product_id, quantity)
                VALUES (?, ?, ?, 1)
                """, tenantId, branchId, productId);
        String managerToken = loginToken(
                "orders-" + tenantId + "@example.test", "manager-password-123", tenant.getSlug()
        );
        String cashierToken = loginToken(
                "order-cashier-" + tenantId + "@example.test", "cashier-password-123", tenant.getSlug()
        );
        String createOrderKey = "order-" + UUID.randomUUID();
        String createOrderRequest = """
                {
                  "branchId": "%s",
                  "supplierName": "Fresh Foods",
                  "lines": [{"productId": "%s", "quantity": 3, "unitCostCents": 200}]
                }
                """.formatted(branchId, productId);
        MvcResult created = mockMvc.perform(post("/api/v1/purchase-orders")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", createOrderKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createOrderRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andReturn();
        JsonNode order = objectMapper.readTree(created.getResponse().getContentAsString());
        String orderId = order.get("id").asText();
        String orderLineId = order.get("lines").get(0).get("id").asText();
        mockMvc.perform(post("/api/v1/purchase-orders")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", createOrderKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createOrderRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(orderId));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM purchase_orders WHERE tenant_id = ?",
                Integer.class, tenantId));
        mockMvc.perform(post("/api/v1/purchase-orders")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", createOrderKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createOrderRequest.replace("\"quantity\": 3", "\"quantity\": 4")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"));
        mockMvc.perform(post("/api/v1/purchase-orders")
                        .header("Authorization", "Bearer " + cashierToken)
                        .header("Idempotency-Key", "cashier-order-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createOrderRequest))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/purchase-orders/" + orderId + "/receipts")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", "wrong-branch-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "supplierReference": "WRONG-BRANCH",
                                  "lines": [{"orderLineId": "%s", "quantity": 1, "unitCostCents": 250}]
                                }
                                """.formatted(unassignedBranchId, orderLineId)))
                .andExpect(status().isForbidden());

        String receiptKey = "receipt-" + UUID.randomUUID();
        String receiptRequest = """
                {
                  "branchId": "%s",
                  "supplierReference": "NOTE-001",
                  "lines": [{"orderLineId": "%s", "quantity": 2, "unitCostCents": 250}]
                }
                """.formatted(branchId, orderLineId);
        MvcResult partialReceipt = mockMvc.perform(post("/api/v1/purchase-orders/" + orderId + "/receipts")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", receiptKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(receiptRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PARTIALLY_RECEIVED"))
                .andExpect(jsonPath("$.lines[0].receivedQuantity").value(2))
                .andReturn();
        String partialOrderId = objectMapper.readTree(partialReceipt.getResponse().getContentAsString())
                .get("id").asText();
        mockMvc.perform(post("/api/v1/purchase-orders/" + orderId + "/receipts")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", receiptKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(receiptRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(partialOrderId))
                .andExpect(jsonPath("$.lines[0].receivedQuantity").value(2));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM deliveries WHERE tenant_id = ? AND purchase_order_id = ?",
                Integer.class, tenantId, UUID.fromString(orderId)));
        org.junit.jupiter.api.Assertions.assertEquals(3, jdbcTemplate.queryForObject(
                "SELECT quantity FROM stock_balances WHERE tenant_id = ? AND branch_id = ? AND product_id = ?",
                java.math.BigDecimal.class, tenantId, branchId, productId).intValue());

        mockMvc.perform(post("/api/v1/purchase-orders/" + orderId + "/receipts")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", "excess-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "supplierReference": "NOTE-002",
                                  "lines": [{"orderLineId": "%s", "quantity": 2, "unitCostCents": 250}]
                                }
                                """.formatted(branchId, orderLineId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RECEIPT_EXCEEDS_OUTSTANDING"));

        mockMvc.perform(post("/api/v1/purchase-orders/" + orderId + "/receipts")
                        .header("Authorization", "Bearer " + managerToken)
                        .header("Idempotency-Key", "final-" + UUID.randomUUID())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "branchId": "%s",
                                  "supplierReference": "NOTE-003",
                                  "lines": [{"orderLineId": "%s", "quantity": 1, "unitCostCents": 275}]
                                }
                                """.formatted(branchId, orderLineId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("RECEIVED"))
                .andExpect(jsonPath("$.lines[0].receivedQuantity").value(3));
        org.junit.jupiter.api.Assertions.assertEquals(4, jdbcTemplate.queryForObject(
                "SELECT quantity FROM stock_balances WHERE tenant_id = ? AND branch_id = ? AND product_id = ?",
                java.math.BigDecimal.class, tenantId, branchId, productId).intValue());
        org.junit.jupiter.api.Assertions.assertEquals(2, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM stock_movements WHERE tenant_id = ? AND source_type = 'DELIVERY'",
                Integer.class, tenantId));

        mockMvc.perform(get("/api/v1/purchase-orders?branchId=" + branchId)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status").value("RECEIVED"));
        mockMvc.perform(get("/api/v1/purchase-orders?branchId=" + unassignedBranchId)
                        .header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
    }

    private String loginToken(String email, String password, String tenantSlug) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email": "%s", "password": "%s", "tenantSlug": "%s"}
                                """.formatted(email, password, tenantSlug)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
}
