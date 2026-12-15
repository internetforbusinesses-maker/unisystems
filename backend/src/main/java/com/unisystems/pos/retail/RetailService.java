package com.unisystems.pos.retail;

import com.unisystems.pos.shared.RetailRuleException;
import com.unisystems.pos.tenant.TenantContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class RetailService {
    private static final RowMapper<BranchView> BRANCH_MAPPER = (rs, row) -> new BranchView(
            rs.getObject("id", UUID.class),
            rs.getString("name"),
            rs.getString("slug"),
            rs.getString("currency"),
            rs.getString("timezone")
    );
    private static final RowMapper<RegisterView> REGISTER_MAPPER = (rs, row) -> new RegisterView(
            rs.getObject("id", UUID.class),
            rs.getObject("branch_id", UUID.class),
            rs.getString("name")
    );
    private static final RowMapper<ShiftView> SHIFT_MAPPER = (rs, row) -> new ShiftView(
            rs.getObject("id", UUID.class),
            rs.getObject("branch_id", UUID.class),
            rs.getObject("register_id", UUID.class),
            rs.getObject("cashier_id", UUID.class),
            rs.getString("status"),
            rs.getLong("opening_cash_cents"),
            rs.getObject("expected_cash_cents") == null ? null : rs.getLong("expected_cash_cents"),
            rs.getObject("counted_cash_cents") == null ? null : rs.getLong("counted_cash_cents"),
            rs.getObject("variance_cents") == null ? null : rs.getLong("variance_cents"),
            rs.getTimestamp("opened_at").toInstant(),
            rs.getTimestamp("closed_at") == null ? null : rs.getTimestamp("closed_at").toInstant()
    );

    private final JdbcTemplate jdbc;
    private final TenantContext tenantContext;

    public RetailService(JdbcTemplate jdbc, TenantContext tenantContext) {
        this.jdbc = jdbc;
        this.tenantContext = tenantContext;
    }

    private DeliveryView deliveryById(UUID deliveryId) {
        DeliveryHeader header = jdbc.query("""
                SELECT id, supplier_name, reference, received_at
                FROM deliveries WHERE tenant_id = ? AND id = ?
                """, (rs, row) -> new DeliveryHeader(
                rs.getObject("id", UUID.class),
                rs.getString("supplier_name"),
                rs.getString("reference"),
                rs.getTimestamp("received_at").toInstant()
        ), tenantId(), deliveryId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("DELIVERY_NOT_FOUND", "The delivery was not found."));
        List<DeliveryLineView> lines = jdbc.query("""
                SELECT product_id, product_name, quantity, unit, unit_cost_cents, line_cost_cents
                FROM delivery_lines WHERE tenant_id = ? AND delivery_id = ? ORDER BY id
                """, (rs, row) -> new DeliveryLineView(
                rs.getObject("product_id", UUID.class), rs.getString("product_name"),
                rs.getBigDecimal("quantity"), rs.getString("unit"),
                rs.getLong("unit_cost_cents"), rs.getLong("line_cost_cents")
        ), tenantId(), deliveryId);
        long totalCost = lines.stream().mapToLong(DeliveryLineView::lineCostCents).sum();
        return new DeliveryView(header.id(), header.supplierName(), header.reference(),
                header.receivedAt(), totalCost, lines);
    }

    @Transactional(readOnly = true)
    public List<BranchView> branches() {
        return jdbc.query("""
                SELECT b.id, b.name, b.slug, b.currency, b.timezone
                FROM branches b
                JOIN branch_memberships bm
                  ON bm.tenant_id = b.tenant_id AND bm.branch_id = b.id
                WHERE b.tenant_id = ? AND bm.user_id = ? AND b.active = TRUE
                ORDER BY b.name
                """, BRANCH_MAPPER, tenantId(), userId());
    }

    @Transactional(readOnly = true)
    public List<RegisterView> registers(UUID branchId) {
        requireBranch(branchId);
        return jdbc.query("""
                SELECT id, branch_id, name
                FROM registers
                WHERE tenant_id = ? AND branch_id = ? AND active = TRUE
                ORDER BY name
                """, REGISTER_MAPPER, tenantId(), branchId);
    }

    @Transactional
    public ShiftView openShift(OpenShiftCommand command) {
        requireBranch(command.branchId());
        if (command.openingCashCents() < 0) {
            throw RetailRuleException.badRequest("INVALID_OPENING_CASH", "Opening cash cannot be negative.");
        }
        requireRegister(command.branchId(), command.registerId());
        UUID shiftId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO register_shifts (
                    id, tenant_id, branch_id, register_id, cashier_id, status, opening_cash_cents
                )
                VALUES (?, ?, ?, ?, ?, 'OPEN', ?)
                """, shiftId, tenantId(), command.branchId(), command.registerId(), userId(),
                command.openingCashCents());
        audit(command.branchId(), "SHIFT_OPENED", "REGISTER_SHIFT", shiftId, null);
        return shiftById(shiftId);
    }

    @Transactional(readOnly = true)
    public ShiftView currentShift(UUID branchId, UUID registerId) {
        requireBranch(branchId);
        return jdbc.query("""
                SELECT id, branch_id, register_id, cashier_id, status, opening_cash_cents,
                       expected_cash_cents, counted_cash_cents, variance_cents, opened_at, closed_at
                FROM register_shifts
                WHERE tenant_id = ? AND branch_id = ? AND register_id = ?
                  AND status = 'OPEN' AND cashier_id = ?
                """, SHIFT_MAPPER, tenantId(), branchId, registerId, userId())
                .stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound(
                        "OPEN_SHIFT_NOT_FOUND", "No open shift was found for this register and user."
                ));
    }

    @Transactional(readOnly = true)
    public List<ShiftView> openShifts(UUID branchId) {
        requireManager();
        requireBranch(branchId);
        return jdbc.query("""
                SELECT s.id, s.branch_id, s.register_id, s.cashier_id, s.status, s.opening_cash_cents,
                       s.opening_cash_cents
                         + COALESCE((
                             SELECT SUM(t.received_cents - t.change_cents)
                             FROM tenders t
                             JOIN sales sale ON sale.tenant_id = t.tenant_id AND sale.id = t.sale_id
                             WHERE sale.tenant_id = s.tenant_id AND sale.shift_id = s.id
                               AND t.status = 'COMPLETED'
                         ), 0)
                         - COALESCE((
                             SELECT SUM(r.refund_cents)
                             FROM returns r
                             WHERE r.tenant_id = s.tenant_id AND r.processor_shift_id = s.id
                               AND r.settlement_method = 'CASH' AND r.settlement_status = 'RECORDED'
                         ), 0) AS expected_cash_cents,
                       s.counted_cash_cents, s.variance_cents, s.opened_at, s.closed_at
                FROM register_shifts s
                WHERE s.tenant_id = ? AND s.branch_id = ? AND s.status = 'OPEN'
                ORDER BY s.opened_at, s.id
                """, SHIFT_MAPPER, tenantId(), branchId);
    }

    @Transactional
    public ShiftView closeShift(UUID shiftId, CloseShiftCommand command) {
        ShiftRow shift = lockShift(shiftId);
        requireBranch(shift.branchId());
        requireShiftOwnerOrManager(shift.cashierId());
        if (!"OPEN".equals(shift.status())) {
            throw RetailRuleException.conflict("SHIFT_NOT_OPEN", "This register shift is already closed.");
        }
        if (command.countedCashCents() < 0) {
            throw RetailRuleException.badRequest("INVALID_COUNTED_CASH", "Counted cash cannot be negative.");
        }
        long expectedCash = jdbc.queryForObject("""
                SELECT ? + COALESCE(SUM(t.received_cents - t.change_cents), 0)
                     - COALESCE((
                         SELECT SUM(r.refund_cents)
                         FROM returns r
                         WHERE r.tenant_id = ? AND r.processor_shift_id = ?
                           AND r.settlement_method = 'CASH' AND r.settlement_status = 'RECORDED'
                     ), 0)
                FROM tenders t
                JOIN sales s ON s.tenant_id = t.tenant_id AND s.id = t.sale_id
                WHERE s.tenant_id = ? AND s.shift_id = ? AND t.status = 'COMPLETED'
                """, Long.class, shift.openingCashCents(), tenantId(), shiftId, tenantId(), shiftId);
        long variance = command.countedCashCents() - expectedCash;
        jdbc.update("""
                UPDATE register_shifts
                SET status = 'CLOSED', expected_cash_cents = ?, counted_cash_cents = ?,
                    variance_cents = ?, close_note = ?, closed_at = CURRENT_TIMESTAMP
                WHERE tenant_id = ? AND id = ? AND status = 'OPEN'
                """, expectedCash, command.countedCashCents(), variance, cleanNote(command.note()),
                tenantId(), shiftId);
        audit(shift.branchId(), "SHIFT_CLOSED", "REGISTER_SHIFT", shiftId,
                "expected=" + expectedCash + ";counted=" + command.countedCashCents() + ";variance=" + variance);
        return shiftById(shiftId);
    }

    @Transactional
    public SaleView completeSale(String idempotencyKey, CompleteSaleCommand command) {
        requireBranch(command.branchId());
        requireRegister(command.branchId(), command.registerId());
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 120) {
            throw RetailRuleException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "A valid idempotency key is required.");
        }
        if (command.lines() == null || command.lines().isEmpty() || command.lines().size() > 100) {
            throw RetailRuleException.badRequest("INVALID_SALE_LINES", "A sale must contain between one and 100 lines.");
        }
        if (command.cashReceivedCents() < 0) {
            throw RetailRuleException.badRequest("INVALID_CASH_TENDER", "Cash received cannot be negative.");
        }
        String requestHash = hashSale(command);
        SaleIdempotency existing = jdbc.query("""
                SELECT id, request_hash FROM sales
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new SaleIdempotency(rs.getObject("id", UUID.class), rs.getString("request_hash")),
                tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            if (!MessageDigest.isEqual(existing.requestHash().getBytes(StandardCharsets.US_ASCII),
                    requestHash.getBytes(StandardCharsets.US_ASCII))) {
                throw RetailRuleException.conflict(
                        "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different sale."
                );
            }
            return saleById(existing.saleId());
        }

        ShiftRow shift = lockShift(command.shiftId());
        if (!shift.branchId().equals(command.branchId()) || !shift.registerId().equals(command.registerId())) {
            throw RetailRuleException.badRequest("SHIFT_REGISTER_MISMATCH", "The shift does not match the selected register.");
        }
        if (!"OPEN".equals(shift.status())) {
            throw RetailRuleException.conflict("SHIFT_NOT_OPEN", "An open shift is required to complete a sale.");
        }
        requireShiftOwnerOrManager(shift.cashierId());
        BranchRules branch = branchRules(command.branchId());
        if (branch.taxEnabled()) {
            throw RetailRuleException.conflict(
                    "TAX_CONFIGURATION_PENDING", "Tax is enabled but the approved tax calculation is not configured."
            );
        }

        UUID saleId = UUID.randomUUID();
        List<PreparedSaleLine> prepared = new ArrayList<>();
        Set<UUID> distinctProducts = new HashSet<>();
        long subtotal = 0;
        for (SaleLineCommand line : command.lines()) {
            if (line.productId() == null || line.quantity() == null || line.quantity().signum() <= 0) {
                throw RetailRuleException.badRequest("INVALID_SALE_LINE", "Each sale line needs a product and positive quantity.");
            }
            if (!distinctProducts.add(line.productId())) {
                throw RetailRuleException.badRequest("DUPLICATE_SALE_PRODUCT", "A product may appear only once in a sale.");
            }
        }
        Map<UUID, ProductRow> lockedProducts = new java.util.HashMap<>();
        distinctProducts.stream().sorted().forEach(productId ->
                lockedProducts.put(productId, productForSale(productId)));
        for (SaleLineCommand line : command.lines()) {
            ProductRow product = lockedProducts.get(line.productId());
            if (line.quantity().scale() > product.quantityPrecision()) {
                throw RetailRuleException.badRequest(
                        "INVALID_QUANTITY_PRECISION",
                        "Quantity exceeds the configured precision for " + product.name() + "."
                );
            }
            BigDecimal factor = product.conversionFactor();
            if (factor == null) {
                if (!product.sellingUnit().equals(product.stockUnit())) {
                    throw RetailRuleException.conflict(
                            "UNIT_CONVERSION_REQUIRED",
                            "An explicit selling-to-stock conversion is required for " + product.name() + "."
                    );
                }
                factor = BigDecimal.ONE;
            }
            BigDecimal stockQuantity = line.quantity().multiply(factor).setScale(6, RoundingMode.UNNECESSARY);
            long lineTotal = BigDecimal.valueOf(product.priceCents()).multiply(line.quantity())
                    .setScale(0, RoundingMode.HALF_UP).longValueExact();
            subtotal = Math.addExact(subtotal, lineTotal);
            prepared.add(new PreparedSaleLine(product, line.quantity(), stockQuantity, lineTotal));
        }
        if (command.cashReceivedCents() < subtotal) {
            throw RetailRuleException.badRequest(
                    "INSUFFICIENT_CASH_TENDER", "Cash received must cover the sale total."
            );
        }
        for (PreparedSaleLine line : prepared) {
            BigDecimal available = lockedStockBalance(command.branchId(), line.product().id());
            if (available.compareTo(line.stockQuantity()) < 0) {
                throw RetailRuleException.conflict(
                        "INSUFFICIENT_STOCK",
                        "Available stock is insufficient for " + line.product().name() + "."
                );
            }
        }

        jdbc.update("""
                INSERT INTO sales (
                    id, tenant_id, branch_id, register_id, shift_id, cashier_id, idempotency_key,
                    request_hash, status, currency, subtotal_cents, tax_cents, total_cents
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, 0, ?)
                """, saleId, tenantId(), command.branchId(), command.registerId(), command.shiftId(),
                userId(), idempotencyKey, requestHash, branch.currency(), subtotal, subtotal);
        for (PreparedSaleLine line : prepared) {
            UUID saleLineId = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO sale_lines (
                        id, tenant_id, sale_id, product_id, product_name, sku, quantity, selling_unit,
                        stock_quantity, stock_unit, quantity_precision, unit_price_cents, line_total_cents
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, saleLineId, tenantId(), saleId, line.product().id(), line.product().name(),
                    line.product().sku(), line.quantity(), line.product().sellingUnit(), line.stockQuantity(),
                    line.product().stockUnit(), line.product().quantityPrecision(),
                    line.product().priceCents(), line.lineTotalCents());
            jdbc.update("""
                    UPDATE stock_balances SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP
                    WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                    """, line.stockQuantity(), tenantId(), command.branchId(), line.product().id());
            addMovement(command.branchId(), line.product().id(), "SALE", line.stockQuantity().negate(),
                    line.stockQuantity(), line.product().stockUnit(), "SALE", saleId, null);
        }
        long change = command.cashReceivedCents() - subtotal;
        jdbc.update("""
                INSERT INTO tenders (id, tenant_id, sale_id, method, status, amount_cents, received_cents, change_cents)
                VALUES (?, ?, ?, 'CASH', 'COMPLETED', ?, ?, ?)
                """, UUID.randomUUID(), tenantId(), saleId, subtotal, command.cashReceivedCents(), change);
        audit(command.branchId(), "SALE_COMPLETED", "SALE", saleId, "cash_amount_cents=" + subtotal);
        return saleById(saleId);
    }

    @Transactional
    public ReturnView createReturn(String idempotencyKey, ReturnCommand command) {
        requireManager();
        requireBranch(command.branchId());
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 120) {
            throw RetailRuleException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "A valid idempotency key is required.");
        }
        if (!command.cashRefunded()) {
            throw RetailRuleException.badRequest(
                    "CASH_REFUND_CONFIRMATION_REQUIRED",
                    "Confirm that the cash refund has been physically paid before recording the return."
            );
        }
        if (command.reason() == null || command.reason().isBlank() || command.reason().length() > 240) {
            throw RetailRuleException.badRequest("RETURN_REASON_REQUIRED", "A return reason is required.");
        }
        if (command.lines() == null || command.lines().isEmpty() || command.lines().size() > 100) {
            throw RetailRuleException.badRequest("INVALID_RETURN_LINES", "A return must contain between one and 100 lines.");
        }
        String requestHash = hashReturn(command);
        ReturnIdempotency existing = jdbc.query("""
                SELECT id, request_hash FROM returns
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new ReturnIdempotency(
                rs.getObject("id", UUID.class), rs.getString("request_hash")
        ), tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            if (!MessageDigest.isEqual(existing.requestHash().getBytes(StandardCharsets.US_ASCII),
                    requestHash.getBytes(StandardCharsets.US_ASCII))) {
                throw RetailRuleException.conflict(
                        "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different return."
                );
            }
            return returnById(existing.returnId());
        }
        ShiftRow processorShift = lockShift(command.processorShiftId());
        if (!"OPEN".equals(processorShift.status())
                || !processorShift.branchId().equals(command.branchId())) {
            throw RetailRuleException.conflict("OPEN_PROCESSOR_SHIFT_REQUIRED", "An open shift at this branch is required.");
        }
        requireShiftOwnerOrManager(processorShift.cashierId());
        SaleHead sale = lockSale(command.saleId(), command.branchId());
        if (!sale.currency().equals(branchRules(command.branchId()).currency())) {
            throw RetailRuleException.conflict("CURRENCY_MISMATCH", "Return currency does not match the original sale.");
        }

        UUID returnId = UUID.randomUUID();
        long refundTotal = 0;
        List<PreparedReturnLine> prepared = new ArrayList<>();
        Set<UUID> uniqueLines = new HashSet<>();
        for (ReturnLineCommand line : command.lines()) {
            if (line.saleLineId() == null || line.quantity() == null || line.quantity().signum() <= 0
                    || !uniqueLines.add(line.saleLineId())) {
                throw RetailRuleException.badRequest("INVALID_RETURN_LINE", "Return lines must be unique with positive quantities.");
            }
            SaleLineRow original = lockSaleLine(sale.id(), line.saleLineId());
            BigDecimal remaining = original.quantity().subtract(original.returnedQuantity());
            if (line.quantity().compareTo(remaining) > 0) {
                throw RetailRuleException.conflict(
                        "RETURN_QUANTITY_EXCEEDED", "Return quantity exceeds the remaining eligible quantity."
                );
            }
            if (line.quantity().scale() > original.quantityPrecision()) {
                throw RetailRuleException.badRequest(
                        "INVALID_QUANTITY_PRECISION", "Return quantity exceeds the original product precision."
                );
            }
            long alreadyRefunded = jdbc.queryForObject("""
                    SELECT COALESCE(SUM(refund_cents), 0) FROM return_lines
                    WHERE tenant_id = ? AND sale_line_id = ?
                    """, Long.class, tenantId(), line.saleLineId());
            long lineRefund = line.quantity().compareTo(remaining) == 0
                    ? original.lineTotalCents() - alreadyRefunded
                    : BigDecimal.valueOf(original.lineTotalCents())
                            .multiply(line.quantity())
                            .divide(original.quantity(), 0, RoundingMode.HALF_UP)
                            .longValueExact();
            refundTotal = Math.addExact(refundTotal, lineRefund);
            prepared.add(new PreparedReturnLine(original, line, lineRefund));
        }

        jdbc.update("""
                INSERT INTO returns (
                    id, tenant_id, branch_id, sale_id, processor_id, processor_shift_id,
                    processor_register_id, idempotency_key, request_hash, reason, refund_cents,
                    currency, settlement_method, settlement_status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CASH', 'RECORDED')
                """, returnId, tenantId(), command.branchId(), sale.id(), userId(), processorShift.id(),
                processorShift.registerId(), idempotencyKey, requestHash, command.reason().trim(),
                refundTotal, sale.currency());
        for (PreparedReturnLine line : prepared) {
            SaleLineRow original = line.original();
            ReturnLineCommand requested = line.command();
            UUID returnLineId = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO return_lines (
                        id, tenant_id, return_id, sale_line_id, quantity, refund_cents, disposition, condition
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """, returnLineId, tenantId(), returnId, original.id(), requested.quantity(),
                    line.refundCents(), requested.disposition(), requested.condition());
            jdbc.update("""
                    UPDATE sale_lines SET returned_quantity = returned_quantity + ?
                    WHERE tenant_id = ? AND id = ?
                    """, requested.quantity(), tenantId(), original.id());
            BigDecimal returnedStockQuantity = original.stockQuantity()
                    .multiply(requested.quantity())
                    .divide(original.quantity(), 6, RoundingMode.HALF_UP);
            BigDecimal delta = BigDecimal.ZERO;
            String movementType = switch (requested.disposition()) {
                case "SELLABLE" -> {
                    String currentStockUnit = currentProductStockUnit(original.productId());
                    if (!currentStockUnit.equals(original.stockUnit())) {
                        throw RetailRuleException.conflict(
                                "RETURN_UNIT_CHANGED",
                                "The product stock unit changed after sale; this return cannot be restocked automatically."
                        );
                    }
                    delta = returnedStockQuantity;
                    yield "RETURN_SELLABLE";
                }
                case "QUARANTINE" -> "RETURN_QUARANTINE";
                case "SUPPLIER_RETURN" -> "RETURN_SUPPLIER";
                case "WRITE_OFF" -> "RETURN_WRITE_OFF";
                default -> throw RetailRuleException.badRequest("INVALID_DISPOSITION", "Return disposition is invalid.");
            };
            if (delta.signum() > 0) {
                jdbc.update("""
                        UPDATE stock_balances SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP
                        WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                        """, delta, tenantId(), command.branchId(), original.productId());
            }
            addMovement(command.branchId(), original.productId(), movementType, delta, returnedStockQuantity,
                    original.stockUnit(), "RETURN", returnId, command.reason().trim());
        }
        String returnStatus = jdbc.queryForObject("""
                SELECT CASE
                    WHEN SUM(quantity - returned_quantity) = 0 THEN 'RETURNED'
                    ELSE 'PARTIALLY_RETURNED'
                END
                FROM sale_lines WHERE tenant_id = ? AND sale_id = ?
                """, String.class, tenantId(), sale.id());
        jdbc.update("UPDATE sales SET status = ? WHERE tenant_id = ? AND id = ?",
                returnStatus, tenantId(), sale.id());
        audit(command.branchId(), "RETURN_RECORDED", "RETURN", returnId,
                "sale_id=" + sale.id() + ";refund_cents=" + refundTotal);
        return returnById(returnId);
    }

    @Transactional
    public StockView adjustStock(String idempotencyKey, StockCommand command) {
        requireManager();
        requireBranch(command.branchId());
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 120) {
            throw RetailRuleException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "A valid idempotency key is required.");
        }
        if (command.reason() == null || command.reason().isBlank() || command.reason().length() > 240) {
            throw RetailRuleException.badRequest("STOCK_REASON_REQUIRED", "A stock movement reason is required.");
        }
        if (command.quantity() == null || command.quantity().signum() < 0
                || (!"COUNT_ADJUSTMENT".equals(command.movementType()) && command.quantity().signum() == 0)) {
            throw RetailRuleException.badRequest(
                    "INVALID_STOCK_QUANTITY",
                    "Stock quantity must be positive, except a stock count may record zero."
            );
        }
        if (!Set.of("OPENING", "COUNT_ADJUSTMENT", "WASTE").contains(command.movementType())) {
            throw RetailRuleException.badRequest("INVALID_MOVEMENT_TYPE", "This stock movement type is not supported.");
        }
        ProductRow product = productForSale(command.productId());
        if (!product.stockUnit().equals(command.unit())) {
            throw RetailRuleException.badRequest("STOCK_UNIT_MISMATCH", "Stock movement must use the product's stock unit.");
        }
        if (command.quantity().scale() > product.quantityPrecision()) {
            throw RetailRuleException.badRequest(
                    "INVALID_QUANTITY_PRECISION", "Stock quantity exceeds the product's configured precision."
            );
        }
        String requestHash = hashStock(command);
        jdbc.queryForObject("SELECT id FROM tenants WHERE id = ? FOR UPDATE", UUID.class, tenantId());
        StockIdempotency existing = jdbc.query("""
                SELECT idempotency_key, request_hash FROM stock_movements
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new StockIdempotency(
                rs.getString("idempotency_key"), rs.getString("request_hash")
        ), tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            if (!MessageDigest.isEqual(existing.requestHash().getBytes(StandardCharsets.US_ASCII),
                    requestHash.getBytes(StandardCharsets.US_ASCII))) {
                throw RetailRuleException.conflict(
                        "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different stock movement."
                );
            }
            return new StockView(product.id(), product.name(),
                    lockedStockBalance(command.branchId(), product.id()), product.stockUnit());
        }
        BigDecimal current = lockedStockBalance(command.branchId(), product.id());
        BigDecimal delta = switch (command.movementType()) {
            case "OPENING" -> command.quantity();
            case "RECEIPT" -> throw RetailRuleException.badRequest(
                    "DELIVERY_REQUIRED", "Use the delivery receiving workflow to increase stock."
            );
            case "COUNT_ADJUSTMENT" -> command.quantity().subtract(current);
            case "WASTE" -> command.quantity().negate();
            default -> throw RetailRuleException.badRequest("INVALID_MOVEMENT_TYPE", "This stock movement type is not supported.");
        };
        if ("OPENING".equals(command.movementType()) && current.signum() != 0) {
            throw RetailRuleException.conflict("OPENING_STOCK_EXISTS", "Opening stock can only be recorded against a zero balance.");
        }
        if ("OPENING".equals(command.movementType())) {
            Boolean alreadyRecorded = jdbc.queryForObject("""
                    SELECT EXISTS (
                        SELECT 1 FROM stock_movements
                        WHERE tenant_id = ? AND branch_id = ? AND product_id = ? AND movement_type = 'OPENING'
                    )
                    """, Boolean.class, tenantId(), command.branchId(), product.id());
            if (Boolean.TRUE.equals(alreadyRecorded)) {
                throw RetailRuleException.conflict("OPENING_STOCK_EXISTS", "Opening stock has already been recorded.");
            }
        }
        BigDecimal updated = current.add(delta);
        if (updated.signum() < 0) {
            throw RetailRuleException.conflict("INSUFFICIENT_STOCK", "The movement would make stock negative.");
        }
        jdbc.update("""
                UPDATE stock_balances SET quantity = ?, updated_at = CURRENT_TIMESTAMP
                WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                """, updated, tenantId(), command.branchId(), product.id());
        String source = switch (command.movementType()) {
            case "OPENING" -> "OPENING";
            case "RECEIPT" -> "DELIVERY";
            case "WASTE" -> "WASTE";
            default -> "COUNT";
        };
        addMovement(command.branchId(), product.id(), command.movementType(), delta, command.quantity(),
                command.unit(), source, null, command.reason().trim(), idempotencyKey, requestHash);
        audit(command.branchId(), "STOCK_MOVEMENT_POSTED", "PRODUCT", product.id(),
                command.movementType() + ";quantity=" + command.quantity().toPlainString());
        return new StockView(product.id(), product.name(), updated, product.stockUnit());
    }

    @Transactional
    public DeliveryView recordDelivery(String idempotencyKey, DeliveryCommand command) {
        requireManager();
        requireBranch(command.branchId());
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 120) {
            throw RetailRuleException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "A valid idempotency key is required.");
        }
        if (command.supplierName() == null || command.supplierName().isBlank()
                || command.supplierName().length() > 160
                || command.reference() == null || command.reference().isBlank()
                || command.reference().length() > 120) {
            throw RetailRuleException.badRequest(
                    "DELIVERY_DETAILS_REQUIRED", "Supplier and delivery reference are required."
            );
        }
        if (command.lines() == null || command.lines().isEmpty() || command.lines().size() > 100) {
            throw RetailRuleException.badRequest("INVALID_DELIVERY_LINES", "A delivery must contain between one and 100 lines.");
        }
        String requestHash = hashDelivery(command);
        ReturnIdempotency existing = jdbc.query("""
                SELECT id, request_hash FROM deliveries
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new ReturnIdempotency(
                rs.getObject("id", UUID.class), rs.getString("request_hash")
        ), tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            if (!MessageDigest.isEqual(existing.requestHash().getBytes(StandardCharsets.US_ASCII),
                    requestHash.getBytes(StandardCharsets.US_ASCII))) {
                throw RetailRuleException.conflict(
                        "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different delivery."
                );
            }
            return deliveryById(existing.returnId());
        }
        Set<UUID> productIds = new HashSet<>();
        List<PreparedDeliveryLine> lines = new ArrayList<>();
        for (DeliveryLineCommand line : command.lines()) {
            if (line.productId() == null || line.quantity() == null || line.quantity().signum() <= 0
                    || line.unitCostCents() < 0 || !productIds.add(line.productId())) {
                throw RetailRuleException.badRequest(
                        "INVALID_DELIVERY_LINE",
                        "Delivery lines must be unique and have valid quantities and costs."
                );
            }
        }
        Map<UUID, ProductRow> lockedDeliveryProducts = new java.util.HashMap<>();
        productIds.stream().sorted().forEach(productId ->
                lockedDeliveryProducts.put(productId, productForSale(productId)));
        for (DeliveryLineCommand line : command.lines()) {
            ProductRow product = lockedDeliveryProducts.get(line.productId());
            if (!product.stockUnit().equals(line.unit())) {
                throw RetailRuleException.badRequest("STOCK_UNIT_MISMATCH", "Delivery quantity must use the product's stock unit.");
            }
            if (line.quantity().scale() > product.quantityPrecision()) {
                throw RetailRuleException.badRequest(
                        "INVALID_QUANTITY_PRECISION", "Delivery quantity exceeds the product's configured precision."
                );
            }
            BigDecimal balance = lockedStockBalance(command.branchId(), product.id());
            BigDecimal lineCost = BigDecimal.valueOf(line.unitCostCents()).multiply(line.quantity())
                    .setScale(0, RoundingMode.HALF_UP);
            lines.add(new PreparedDeliveryLine(product, line, balance, lineCost.longValueExact()));
        }
        UUID deliveryId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO deliveries (
                    id, tenant_id, branch_id, supplier_name, reference, idempotency_key, request_hash, received_by
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, deliveryId, tenantId(), command.branchId(), command.supplierName().trim(),
                command.reference().trim(), idempotencyKey, requestHash, userId());
        for (PreparedDeliveryLine line : lines) {
            jdbc.update("""
                    INSERT INTO delivery_lines (
                        id, tenant_id, delivery_id, product_id, product_name, quantity, unit,
                        unit_cost_cents, line_cost_cents
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), tenantId(), deliveryId, line.product().id(), line.product().name(),
                    line.command().quantity(), line.command().unit(), line.command().unitCostCents(),
                    line.lineCostCents());
            jdbc.update("""
                    UPDATE stock_balances SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP
                    WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                    """, line.command().quantity(), tenantId(), command.branchId(), line.product().id());
            addMovement(command.branchId(), line.product().id(), "RECEIPT", line.command().quantity(),
                    line.command().quantity(), line.command().unit(), "DELIVERY", deliveryId,
                    command.reference().trim());
        }
        audit(command.branchId(), "DELIVERY_RECEIVED", "DELIVERY", deliveryId,
                "supplier=" + command.supplierName().trim() + ";reference=" + command.reference().trim());
        return deliveryById(deliveryId);
    }

    @Transactional(readOnly = true)
    public List<PurchaseOrderView> purchaseOrders(UUID branchId) {
        requireManager();
        requireBranch(branchId);
        List<UUID> orderIds = new ArrayList<>(jdbc.query("""
                SELECT id FROM purchase_orders
                WHERE tenant_id = ? AND branch_id = ? AND status <> 'RECEIVED'
                ORDER BY created_at DESC, id DESC
                """, (rs, row) -> rs.getObject("id", UUID.class), tenantId(), branchId));
        orderIds.addAll(jdbc.query("""
                SELECT id FROM purchase_orders
                WHERE tenant_id = ? AND branch_id = ? AND status = 'RECEIVED'
                ORDER BY created_at DESC, id DESC
                LIMIT 100
                """, (rs, row) -> rs.getObject("id", UUID.class), tenantId(), branchId));
        return orderIds.stream().map(this::purchaseOrderById).toList();
    }

    @Transactional
    public PurchaseOrderView createPurchaseOrder(String idempotencyKey, PurchaseOrderCommand command) {
        requireManager();
        requireBranch(command.branchId());
        requireIdempotencyKey(idempotencyKey);
        if (command.supplierName() == null || command.supplierName().isBlank()
                || command.supplierName().length() > 160) {
            throw RetailRuleException.badRequest("SUPPLIER_NAME_REQUIRED", "A supplier name is required.");
        }
        if (command.lines() == null || command.lines().isEmpty() || command.lines().size() > 100) {
            throw RetailRuleException.badRequest(
                    "INVALID_PURCHASE_ORDER_LINES", "A purchase order must contain between one and 100 lines."
            );
        }
        Set<UUID> productIds = new HashSet<>();
        for (PurchaseOrderLineCommand line : command.lines()) {
            if (line == null || line.productId() == null || line.quantity() == null || line.quantity().signum() <= 0
                    || (line.unitCostCents() != null && line.unitCostCents() < 0)
                    || !productIds.add(line.productId())) {
                throw RetailRuleException.badRequest(
                        "INVALID_PURCHASE_ORDER_LINE",
                        "Purchase order lines must be unique and have positive quantities and non-negative costs."
                );
            }
        }
        String requestHash = hashPurchaseOrder(command);
        PurchaseOrderIdempotency existing = jdbc.query("""
                SELECT id, request_hash FROM purchase_orders
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new PurchaseOrderIdempotency(
                rs.getObject("id", UUID.class), rs.getString("request_hash")
        ), tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            requireSameRequest(existing.requestHash(), requestHash, "purchase order");
            return purchaseOrderById(existing.orderId());
        }

        Map<UUID, ProductRow> orderProducts = new java.util.HashMap<>();
        productIds.stream().sorted().forEach(productId -> orderProducts.put(productId, productForSale(productId)));
        for (PurchaseOrderLineCommand line : command.lines()) {
            ProductRow product = orderProducts.get(line.productId());
            if (line.quantity().scale() > product.quantityPrecision()) {
                throw RetailRuleException.badRequest(
                        "INVALID_QUANTITY_PRECISION", "Order quantity exceeds the product's configured precision."
                );
            }
        }

        UUID orderId = UUID.randomUUID();
        String orderNumber = "PO-" + orderId.toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);
        jdbc.update("""
                INSERT INTO purchase_orders (
                    id, tenant_id, branch_id, order_number, supplier_name, status,
                    idempotency_key, request_hash, created_by
                )
                VALUES (?, ?, ?, ?, ?, 'OPEN', ?, ?, ?)
                """, orderId, tenantId(), command.branchId(), orderNumber, command.supplierName().trim(),
                idempotencyKey, requestHash, userId());
        for (PurchaseOrderLineCommand line : command.lines()) {
            ProductRow product = orderProducts.get(line.productId());
            jdbc.update("""
                    INSERT INTO purchase_order_lines (
                        id, tenant_id, order_id, product_id, product_name, sku, stock_unit,
                        ordered_quantity, expected_unit_cost_cents
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), tenantId(), orderId, product.id(), product.name(), product.sku(),
                    product.stockUnit(), line.quantity(), line.unitCostCents());
        }
        audit(command.branchId(), "PURCHASE_ORDER_CREATED", "PURCHASE_ORDER", orderId,
                "supplier=" + command.supplierName().trim() + ";lines=" + command.lines().size());
        return purchaseOrderById(orderId);
    }

    @Transactional
    public PurchaseOrderView receivePurchaseOrder(
            UUID orderId,
            String idempotencyKey,
            PurchaseOrderReceiptCommand command
    ) {
        requireManager();
        if (command.branchId() == null) {
            throw RetailRuleException.badRequest("BRANCH_REQUIRED", "A branch is required for this receipt.");
        }
        requireBranch(command.branchId());
        requireIdempotencyKey(idempotencyKey);
        if (command.supplierReference() == null || command.supplierReference().isBlank()
                || command.supplierReference().length() > 120) {
            throw RetailRuleException.badRequest(
                    "DELIVERY_REFERENCE_REQUIRED", "A supplier delivery reference is required."
            );
        }
        if (command.lines() == null || command.lines().isEmpty() || command.lines().size() > 100) {
            throw RetailRuleException.badRequest(
                    "INVALID_RECEIPT_LINES", "A receipt must contain between one and 100 lines."
            );
        }
        Set<UUID> lineIds = new HashSet<>();
        for (PurchaseOrderReceiptLineCommand line : command.lines()) {
            if (line == null || line.orderLineId() == null || line.quantity() == null
                    || line.quantity().signum() <= 0 || line.unitCostCents() < 0
                    || !lineIds.add(line.orderLineId())) {
                throw RetailRuleException.badRequest(
                        "INVALID_RECEIPT_LINE",
                        "Receipt lines must be unique with positive quantities and non-negative unit costs."
                );
            }
        }
        String requestHash = hashPurchaseOrderReceipt(orderId, command);
        PurchaseOrderReceiptIdempotency existing = jdbc.query("""
                SELECT id, purchase_order_id, request_hash FROM deliveries
                WHERE tenant_id = ? AND idempotency_key = ?
                """, (rs, row) -> new PurchaseOrderReceiptIdempotency(
                rs.getObject("id", UUID.class),
                rs.getObject("purchase_order_id", UUID.class),
                rs.getString("request_hash")
        ), tenantId(), idempotencyKey).stream().findFirst().orElse(null);
        if (existing != null) {
            requireSameRequest(existing.requestHash(), requestHash, "purchase order receipt");
            if (!orderId.equals(existing.orderId())) {
                throw RetailRuleException.conflict(
                        "IDEMPOTENCY_KEY_REUSED", "This idempotency key belongs to a different purchase order receipt."
                );
            }
            return purchaseOrderById(orderId);
        }

        PurchaseOrderHeader order = jdbc.query("""
                SELECT id, branch_id, order_number, supplier_name, status, created_at
                FROM purchase_orders
                WHERE tenant_id = ? AND id = ?
                FOR UPDATE
                """, this::purchaseOrderHeader, tenantId(), orderId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound(
                        "PURCHASE_ORDER_NOT_FOUND", "The purchase order was not found."
                ));
        if (command.branchId() == null || !command.branchId().equals(order.branchId())) {
            throw RetailRuleException.badRequest(
                    "PURCHASE_ORDER_BRANCH_MISMATCH", "The receipt branch does not match the purchase order."
            );
        }
        requireBranch(order.branchId());
        if ("RECEIVED".equals(order.status())) {
            throw RetailRuleException.conflict("PURCHASE_ORDER_RECEIVED", "This purchase order is already fully received.");
        }
        Boolean referenceExists = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM deliveries
                    WHERE tenant_id = ? AND branch_id = ? AND reference = ?
                )
                """, Boolean.class, tenantId(), order.branchId(), command.supplierReference().trim());
        if (Boolean.TRUE.equals(referenceExists)) {
            throw RetailRuleException.conflict(
                    "DELIVERY_REFERENCE_EXISTS", "This delivery reference has already been recorded for the branch."
            );
        }

        Map<UUID, PurchaseOrderLineRow> orderLines = new java.util.HashMap<>();
        lineIds.stream().sorted().forEach(lineId -> jdbc.query("""
                SELECT id, product_id, product_name, sku, stock_unit, ordered_quantity,
                       received_quantity, expected_unit_cost_cents
                FROM purchase_order_lines
                WHERE tenant_id = ? AND order_id = ? AND id = ?
                FOR UPDATE
                """, (rs, row) -> new PurchaseOrderLineRow(
                rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class),
                rs.getString("product_name"),
                rs.getString("sku"),
                rs.getString("stock_unit"),
                rs.getBigDecimal("ordered_quantity"),
                rs.getBigDecimal("received_quantity"),
                rs.getObject("expected_unit_cost_cents") == null ? null : rs.getLong("expected_unit_cost_cents")
        ), tenantId(), orderId, lineId).stream().findFirst().ifPresent(value -> orderLines.put(lineId, value)));
        if (orderLines.size() != lineIds.size()) {
            throw RetailRuleException.notFound(
                    "PURCHASE_ORDER_LINE_NOT_FOUND", "One or more receipt lines are not on this purchase order."
            );
        }

        Map<UUID, ProductRow> receiptProducts = new java.util.HashMap<>();
        orderLines.values().stream().map(PurchaseOrderLineRow::productId).distinct().sorted()
                .forEach(productId -> receiptProducts.put(productId, productForPurchaseOrderReceipt(productId)));
        List<PreparedPurchaseOrderReceiptLine> receiptLines = new ArrayList<>();
        for (PurchaseOrderReceiptLineCommand line : command.lines()) {
            PurchaseOrderLineRow orderLine = orderLines.get(line.orderLineId());
            ProductRow product = receiptProducts.get(orderLine.productId());
            BigDecimal outstanding = orderLine.orderedQuantity().subtract(orderLine.receivedQuantity());
            if (line.quantity().compareTo(outstanding) > 0) {
                throw RetailRuleException.conflict(
                        "RECEIPT_EXCEEDS_OUTSTANDING",
                        "Received quantity cannot exceed the outstanding quantity for an order line."
                );
            }
            if (line.quantity().scale() > product.quantityPrecision()) {
                throw RetailRuleException.badRequest(
                        "INVALID_QUANTITY_PRECISION", "Receipt quantity exceeds the product's configured precision."
                );
            }
            if (!orderLine.stockUnit().equals(product.stockUnit())) {
                throw RetailRuleException.conflict(
                        "STOCK_UNIT_MISMATCH", "The product stock unit changed after the purchase order was created."
                );
            }
            lockedStockBalance(order.branchId(), product.id());
            long lineCostCents;
            try {
                lineCostCents = BigDecimal.valueOf(line.unitCostCents()).multiply(line.quantity())
                        .setScale(0, RoundingMode.HALF_UP).longValueExact();
            } catch (ArithmeticException exception) {
                throw RetailRuleException.badRequest(
                        "LINE_COST_OUT_OF_RANGE", "The receipt line cost exceeds the supported range."
                );
            }
            receiptLines.add(new PreparedPurchaseOrderReceiptLine(
                    orderLine, product, line, lineCostCents
            ));
        }

        UUID deliveryId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO deliveries (
                    id, tenant_id, branch_id, supplier_name, reference, idempotency_key, request_hash,
                    received_by, purchase_order_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, deliveryId, tenantId(), order.branchId(), order.supplierName(),
                command.supplierReference().trim(), idempotencyKey, requestHash, userId(), orderId);
        for (PreparedPurchaseOrderReceiptLine line : receiptLines) {
            jdbc.update("""
                    INSERT INTO delivery_lines (
                        id, tenant_id, delivery_id, product_id, product_name, quantity, unit,
                        unit_cost_cents, line_cost_cents, purchase_order_line_id
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), tenantId(), deliveryId, line.product().id(), line.product().name(),
                    line.command().quantity(), line.product().stockUnit(), line.command().unitCostCents(),
                    line.lineCostCents(), line.orderLine().id());
            jdbc.update("""
                    UPDATE stock_balances SET quantity = quantity + ?, updated_at = CURRENT_TIMESTAMP
                    WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                    """, line.command().quantity(), tenantId(), order.branchId(), line.product().id());
            jdbc.update("""
                    UPDATE purchase_order_lines
                    SET received_quantity = received_quantity + ?
                    WHERE tenant_id = ? AND order_id = ? AND id = ?
                    """, line.command().quantity(), tenantId(), orderId, line.orderLine().id());
            addMovement(order.branchId(), line.product().id(), "RECEIPT", line.command().quantity(),
                    line.command().quantity(), line.product().stockUnit(), "DELIVERY", deliveryId,
                    command.supplierReference().trim());
        }
        Boolean outstandingLines = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM purchase_order_lines
                    WHERE tenant_id = ? AND order_id = ? AND received_quantity < ordered_quantity
                )
                """, Boolean.class, tenantId(), orderId);
        String nextStatus = Boolean.TRUE.equals(outstandingLines) ? "PARTIALLY_RECEIVED" : "RECEIVED";
        jdbc.update("""
                UPDATE purchase_orders SET status = ?, updated_at = CURRENT_TIMESTAMP
                WHERE tenant_id = ? AND id = ?
                """, nextStatus, tenantId(), orderId);
        audit(order.branchId(), "PURCHASE_ORDER_RECEIVED", "PURCHASE_ORDER", orderId,
                "delivery=" + deliveryId + ";reference=" + command.supplierReference().trim());
        audit(order.branchId(), "DELIVERY_RECEIVED", "DELIVERY", deliveryId,
                "purchaseOrder=" + order.orderNumber() + ";reference=" + command.supplierReference().trim());
        return purchaseOrderById(orderId);
    }

    private PurchaseOrderView purchaseOrderById(UUID orderId) {
        PurchaseOrderHeader header = jdbc.query("""
                SELECT id, branch_id, order_number, supplier_name, status, created_at
                FROM purchase_orders WHERE tenant_id = ? AND id = ?
                """, this::purchaseOrderHeader, tenantId(), orderId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound(
                        "PURCHASE_ORDER_NOT_FOUND", "The purchase order was not found."
                ));
        List<PurchaseOrderLineView> lines = jdbc.query("""
                SELECT id, product_id, product_name, sku, stock_unit, ordered_quantity,
                       received_quantity, expected_unit_cost_cents
                FROM purchase_order_lines
                WHERE tenant_id = ? AND order_id = ?
                ORDER BY id
                """, (rs, row) -> new PurchaseOrderLineView(
                rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class),
                rs.getString("product_name"),
                rs.getString("sku"),
                rs.getString("stock_unit"),
                rs.getBigDecimal("ordered_quantity"),
                rs.getBigDecimal("received_quantity"),
                rs.getObject("expected_unit_cost_cents") == null ? null : rs.getLong("expected_unit_cost_cents")
        ), tenantId(), orderId);
        return new PurchaseOrderView(
                header.id(), header.branchId(), header.orderNumber(), header.supplierName(),
                header.status(), header.createdAt(), lines
        );
    }

    private PurchaseOrderHeader purchaseOrderHeader(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new PurchaseOrderHeader(
                rs.getObject("id", UUID.class),
                rs.getObject("branch_id", UUID.class),
                rs.getString("order_number"),
                rs.getString("supplier_name"),
                rs.getString("status"),
                rs.getTimestamp("created_at").toInstant()
        );
    }

    private void requireIdempotencyKey(String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > 120) {
            throw RetailRuleException.badRequest("IDEMPOTENCY_KEY_REQUIRED", "A valid idempotency key is required.");
        }
    }

    private void requireSameRequest(String previousHash, String requestHash, String operation) {
        if (!MessageDigest.isEqual(previousHash.getBytes(StandardCharsets.US_ASCII),
                requestHash.getBytes(StandardCharsets.US_ASCII))) {
            throw RetailRuleException.conflict(
                    "IDEMPOTENCY_KEY_REUSED", "This idempotency key was already used for a different " + operation + "."
            );
        }
    }

    @Transactional(readOnly = true)
    public List<StockView> stock(UUID branchId) {
        requireBranch(branchId);
        return jdbc.query("""
                SELECT p.id AS product_id, p.name, b.quantity, p.stock_unit
                FROM stock_balances b
                JOIN products p ON p.tenant_id = b.tenant_id AND p.id = b.product_id
                WHERE b.tenant_id = ? AND b.branch_id = ? AND p.active = TRUE
                ORDER BY p.name
                """, (rs, row) -> new StockView(
                rs.getObject("product_id", UUID.class),
                rs.getString("name"),
                rs.getBigDecimal("quantity"),
                rs.getString("stock_unit")
        ), tenantId(), branchId);
    }

    @Transactional(readOnly = true)
    public List<SaleView> sales(UUID branchId, LocalDate from, LocalDate to) {
        requireBranch(branchId);
        BranchRules branch = branchRules(branchId);
        Instant start = from == null ? Instant.EPOCH : from.atStartOfDay(ZoneId.of(branch.timezone())).toInstant();
        Instant end = to == null ? Instant.now().plusSeconds(1)
                : to.plusDays(1).atStartOfDay(ZoneId.of(branch.timezone())).toInstant();
        if (!end.isAfter(start)) {
            throw RetailRuleException.badRequest("INVALID_DATE_RANGE", "Report end date must not precede the start date.");
        }
        List<UUID> ids = jdbc.query("""
                SELECT id FROM sales
                WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND created_at < ?
                  AND (? <> 'CASHIER' OR cashier_id = ?)
                ORDER BY created_at DESC
                LIMIT 500
                """, (rs, row) -> rs.getObject("id", UUID.class), tenantId(), branchId,
                Timestamp.from(start), Timestamp.from(end), tenantContext.currentRole(), userId());
        return ids.stream().map(this::saleById).toList();
    }

    @Transactional(readOnly = true)
    public List<ReturnView> returns(UUID branchId) {
        requireBranch(branchId);
        return jdbc.query("""
                SELECT r.id, r.sale_id, s.cashier_id AS original_cashier_id,
                       original_cashier.display_name AS original_cashier_name,
                       r.processor_id, processor.display_name AS processor_name,
                       r.processor_shift_id, r.processor_register_id, r.reason, r.refund_cents,
                       r.currency, r.settlement_method, r.settlement_status, r.created_at
                FROM returns r
                JOIN sales s ON s.tenant_id = r.tenant_id AND s.id = r.sale_id
                JOIN staff_users original_cashier ON original_cashier.id = s.cashier_id
                JOIN staff_users processor ON processor.id = r.processor_id
                WHERE r.tenant_id = ? AND r.branch_id = ?
                ORDER BY r.created_at DESC
                LIMIT 500
                """, this::returnView, tenantId(), branchId);
    }

    @Transactional(readOnly = true)
    public SalesReport salesReport(UUID branchId, LocalDate from, LocalDate to) {
        requireBranch(branchId);
        BranchRules branch = branchRules(branchId);
        Instant start = from == null ? Instant.EPOCH : from.atStartOfDay(ZoneId.of(branch.timezone())).toInstant();
        Instant end = to == null ? Instant.now().plusSeconds(1)
                : to.plusDays(1).atStartOfDay(ZoneId.of(branch.timezone())).toInstant();
        if (!end.isAfter(start)) {
            throw RetailRuleException.badRequest("INVALID_DATE_RANGE", "Report end date must not precede the start date.");
        }
        List<CashierSales> cashiers = jdbc.query("""
                WITH sales_by_cashier AS (
                    SELECT cashier_id, SUM(total_cents) AS sales_cents, COUNT(*) AS sale_count
                    FROM sales
                    WHERE tenant_id = ? AND branch_id = ? AND created_at >= ? AND created_at < ?
                    GROUP BY cashier_id
                ),
                returns_by_cashier AS (
                    SELECT sale.cashier_id, SUM(r.refund_cents) AS returns_cents
                    FROM returns r
                    JOIN sales sale ON sale.tenant_id = r.tenant_id AND sale.id = r.sale_id
                    WHERE r.tenant_id = ? AND r.branch_id = ? AND r.created_at >= ? AND r.created_at < ?
                      AND r.settlement_status = 'RECORDED'
                    GROUP BY sale.cashier_id
                ),
                cashier_ids AS (
                    SELECT cashier_id FROM sales_by_cashier
                    UNION
                    SELECT cashier_id FROM returns_by_cashier
                )
                SELECT cashier.cashier_id, u.display_name,
                       COALESCE(s.sales_cents, 0) AS sales_cents,
                       COALESCE(r.returns_cents, 0) AS returns_cents,
                       COALESCE(s.sale_count, 0) AS sale_count
                FROM cashier_ids cashier
                JOIN staff_users u ON u.id = cashier.cashier_id
                LEFT JOIN sales_by_cashier s ON s.cashier_id = cashier.cashier_id
                LEFT JOIN returns_by_cashier r ON r.cashier_id = cashier.cashier_id
                ORDER BY u.display_name
                """, (rs, row) -> new CashierSales(
                rs.getObject("cashier_id", UUID.class),
                rs.getString("display_name"),
                rs.getLong("sales_cents"),
                rs.getLong("returns_cents"),
                rs.getLong("sale_count")
        ), tenantId(), branchId, Timestamp.from(start), Timestamp.from(end),
                tenantId(), branchId, Timestamp.from(start), Timestamp.from(end));
        long beforeReturns = cashiers.stream().mapToLong(CashierSales::salesBeforeReturnsCents).sum();
        long returnValue = cashiers.stream().mapToLong(CashierSales::returnsCents).sum();
        return new SalesReport(branch.currency(), beforeReturns, returnValue, beforeReturns - returnValue,
                cashiers.stream().mapToLong(CashierSales::saleCount).sum(), cashiers);
    }

    @Transactional(readOnly = true)
    public List<MovementView> movements(UUID branchId) {
        requireBranch(branchId);
        return jdbc.query("""
                SELECT m.id, m.product_id, p.name AS product_name, m.actor_id, u.display_name AS actor_name,
                       m.movement_type, m.quantity, m.quantity_delta, m.unit, m.source_type, m.source_id,
                       m.reason, m.created_at
                FROM stock_movements m
                JOIN products p ON p.tenant_id = m.tenant_id AND p.id = m.product_id
                JOIN staff_users u ON u.id = m.actor_id
                WHERE m.tenant_id = ? AND m.branch_id = ?
                ORDER BY m.created_at DESC
                LIMIT 500
                """, (rs, row) -> new MovementView(
                rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class),
                rs.getString("product_name"),
                rs.getObject("actor_id", UUID.class),
                rs.getString("actor_name"),
                rs.getString("movement_type"),
                rs.getBigDecimal("quantity"),
                rs.getBigDecimal("quantity_delta"),
                rs.getString("unit"),
                rs.getString("source_type"),
                rs.getObject("source_id", UUID.class),
                rs.getString("reason"),
                rs.getTimestamp("created_at").toInstant()
        ), tenantId(), branchId);
    }

    private ProductRow productForSale(UUID productId) {
        return jdbc.query("""
                SELECT id, name, sku, selling_unit, stock_unit, price_cents, selling_to_stock_factor,
                       quantity_precision
                FROM products
                WHERE tenant_id = ? AND id = ? AND active = TRUE
                FOR UPDATE
                """, (rs, row) -> new ProductRow(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("sku"),
                rs.getString("selling_unit"),
                rs.getString("stock_unit"),
                rs.getLong("price_cents"),
                rs.getBigDecimal("selling_to_stock_factor"),
                rs.getInt("quantity_precision")
        ), tenantId(), productId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("PRODUCT_NOT_FOUND", "An active product was not found."));
    }

    private ProductRow productForPurchaseOrderReceipt(UUID productId) {
        return jdbc.query("""
                SELECT id, name, sku, selling_unit, stock_unit, price_cents, selling_to_stock_factor,
                       quantity_precision
                FROM products
                WHERE tenant_id = ? AND id = ?
                FOR UPDATE
                """, (rs, row) -> new ProductRow(
                rs.getObject("id", UUID.class),
                rs.getString("name"),
                rs.getString("sku"),
                rs.getString("selling_unit"),
                rs.getString("stock_unit"),
                rs.getLong("price_cents"),
                rs.getBigDecimal("selling_to_stock_factor"),
                rs.getInt("quantity_precision")
        ), tenantId(), productId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("PRODUCT_NOT_FOUND", "The product was not found."));
    }

    private BigDecimal lockedStockBalance(UUID branchId, UUID productId) {
        return jdbc.query("""
                SELECT quantity FROM stock_balances
                WHERE tenant_id = ? AND branch_id = ? AND product_id = ?
                FOR UPDATE
                """, (rs, row) -> rs.getBigDecimal("quantity"), tenantId(), branchId, productId)
                .stream().findFirst()
                .orElseThrow(() -> RetailRuleException.conflict(
                        "STOCK_NOT_INITIALIZED", "Stock has not been initialized for this product and branch."
                ));
    }

    private ShiftRow lockShift(UUID shiftId) {
        return jdbc.query("""
                SELECT id, branch_id, register_id, cashier_id, status, opening_cash_cents
                FROM register_shifts WHERE tenant_id = ? AND id = ? FOR UPDATE
                """, (rs, row) -> new ShiftRow(
                rs.getObject("id", UUID.class),
                rs.getObject("branch_id", UUID.class),
                rs.getObject("register_id", UUID.class),
                rs.getObject("cashier_id", UUID.class),
                rs.getString("status"),
                rs.getLong("opening_cash_cents")
        ), tenantId(), shiftId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("SHIFT_NOT_FOUND", "The register shift was not found."));
    }

    private SaleHead lockSale(UUID saleId, UUID branchId) {
        return jdbc.query("""
                SELECT id, cashier_id, currency FROM sales
                WHERE tenant_id = ? AND branch_id = ? AND id = ? FOR UPDATE
                """, (rs, row) -> new SaleHead(
                rs.getObject("id", UUID.class),
                rs.getObject("cashier_id", UUID.class),
                rs.getString("currency")
        ), tenantId(), branchId, saleId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("SALE_NOT_FOUND", "The sale was not found."));
    }

    private SaleLineRow lockSaleLine(UUID saleId, UUID saleLineId) {
        return jdbc.query("""
                SELECT sl.id, sl.product_id, sl.quantity, sl.returned_quantity, sl.stock_quantity,
                       sl.stock_unit, sl.line_total_cents, sl.quantity_precision
                FROM sale_lines sl
                WHERE sl.tenant_id = ? AND sl.sale_id = ? AND sl.id = ?
                FOR UPDATE
                """, (rs, row) -> new SaleLineRow(
                rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class),
                rs.getBigDecimal("quantity"),
                rs.getBigDecimal("returned_quantity"),
                rs.getBigDecimal("stock_quantity"),
                rs.getString("stock_unit"),
                rs.getLong("line_total_cents"),
                rs.getInt("quantity_precision")
        ), tenantId(), saleId, saleLineId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound(
                        "SALE_LINE_NOT_FOUND", "The sale line was not found on the selected sale."
                ));
    }

    private String currentProductStockUnit(UUID productId) {
        return jdbc.query("""
                SELECT stock_unit FROM products WHERE tenant_id = ? AND id = ?
                """, (rs, row) -> rs.getString("stock_unit"), tenantId(), productId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("PRODUCT_NOT_FOUND", "The product was not found."));
    }

    private BranchRules branchRules(UUID branchId) {
        return jdbc.query("""
                SELECT currency, timezone, tax_enabled FROM branches
                WHERE tenant_id = ? AND id = ?
                """, (rs, row) -> new BranchRules(
                rs.getString("currency"), rs.getString("timezone"), rs.getBoolean("tax_enabled")
        ), tenantId(), branchId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("BRANCH_NOT_FOUND", "The branch was not found."));
    }

    private void requireBranch(UUID branchId) {
        Boolean allowed = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM branch_memberships
                    WHERE tenant_id = ? AND branch_id = ? AND user_id = ?
                )
                """, Boolean.class, tenantId(), branchId, userId());
        if (!Boolean.TRUE.equals(allowed)) {
            throw RetailRuleException.forbidden("BRANCH_ACCESS_DENIED", "You do not have access to this branch.");
        }
    }

    private void requireRegister(UUID branchId, UUID registerId) {
        Boolean exists = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM registers
                    WHERE tenant_id = ? AND branch_id = ? AND id = ? AND active = TRUE
                )
                """, Boolean.class, tenantId(), branchId, registerId);
        if (!Boolean.TRUE.equals(exists)) {
            throw RetailRuleException.notFound("REGISTER_NOT_FOUND", "The register was not found at this branch.");
        }
    }

    private void requireManager() {
        String role = tenantContext.currentRole();
        if (!"ADMIN".equals(role) && !"MANAGER".equals(role)) {
            throw RetailRuleException.forbidden("MANAGER_PERMISSION_REQUIRED", "Manager or administrator permission is required.");
        }
    }

    private void requireShiftOwnerOrManager(UUID cashierId) {
        if (!cashierId.equals(userId())) {
            requireManager();
        }
    }

    private void addMovement(
            UUID branchId,
            UUID productId,
            String type,
            BigDecimal delta,
            BigDecimal quantity,
            String unit,
            String source,
            UUID sourceId,
            String reason
    ) {
        addMovement(branchId, productId, type, delta, quantity, unit, source, sourceId, reason, null, null);
    }

    private void addMovement(
            UUID branchId,
            UUID productId,
            String type,
            BigDecimal delta,
            BigDecimal quantity,
            String unit,
            String source,
            UUID sourceId,
            String reason,
            String idempotencyKey,
            String requestHash
    ) {
        jdbc.update("""
                INSERT INTO stock_movements (
                    id, tenant_id, branch_id, product_id, actor_id, movement_type,
                    quantity, quantity_delta, unit, source_type, source_id, reason, idempotency_key, request_hash
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), tenantId(), branchId, productId, userId(), type,
                quantity.abs(), delta, unit, source, sourceId, reason, idempotencyKey, requestHash);
    }

    private void audit(UUID branchId, String action, String entityType, UUID entityId, String details) {
        jdbc.update("""
                INSERT INTO audit_events (id, tenant_id, branch_id, actor_id, action, entity_type, entity_id, details)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), tenantId(), branchId, userId(), action, entityType, entityId, details);
    }

    private ShiftView shiftById(UUID shiftId) {
        return jdbc.query("""
                SELECT id, branch_id, register_id, cashier_id, status, opening_cash_cents,
                       expected_cash_cents, counted_cash_cents, variance_cents, opened_at, closed_at
                FROM register_shifts WHERE tenant_id = ? AND id = ?
                """, SHIFT_MAPPER, tenantId(), shiftId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("SHIFT_NOT_FOUND", "The register shift was not found."));
    }

    private SaleView saleById(UUID saleId) {
        SaleHeader header = jdbc.query("""
                SELECT id, branch_id, register_id, shift_id, cashier_id, currency, status,
                       subtotal_cents, tax_cents, total_cents, created_at
                FROM sales WHERE tenant_id = ? AND id = ?
                """, (rs, row) -> new SaleHeader(
                rs.getObject("id", UUID.class),
                rs.getObject("branch_id", UUID.class),
                rs.getObject("register_id", UUID.class),
                rs.getObject("shift_id", UUID.class),
                rs.getObject("cashier_id", UUID.class),
                rs.getString("currency"),
                rs.getString("status"),
                rs.getLong("subtotal_cents"),
                rs.getLong("tax_cents"),
                rs.getLong("total_cents"),
                rs.getTimestamp("created_at").toInstant()
        ), tenantId(), saleId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("SALE_NOT_FOUND", "The sale was not found."));
        List<SaleLineView> lines = jdbc.query("""
                SELECT id, product_id, product_name, sku, quantity, selling_unit, stock_quantity,
                       stock_unit, unit_price_cents, line_total_cents, returned_quantity
                FROM sale_lines WHERE tenant_id = ? AND sale_id = ? ORDER BY id
                """, (rs, row) -> new SaleLineView(
                rs.getObject("id", UUID.class),
                rs.getObject("product_id", UUID.class),
                rs.getString("product_name"),
                rs.getString("sku"),
                rs.getBigDecimal("quantity"),
                rs.getString("selling_unit"),
                rs.getBigDecimal("stock_quantity"),
                rs.getString("stock_unit"),
                rs.getLong("unit_price_cents"),
                rs.getLong("line_total_cents"),
                rs.getBigDecimal("returned_quantity")
        ), tenantId(), saleId);
        return new SaleView(header.id(), header.branchId(), header.registerId(), header.shiftId(), header.cashierId(),
                header.currency(), header.status(), header.subtotalCents(), header.taxCents(), header.totalCents(),
                header.createdAt(), lines);
    }

    private ReturnView returnById(UUID returnId) {
        return jdbc.query("""
                SELECT r.id, r.sale_id, s.cashier_id AS original_cashier_id,
                       original_cashier.display_name AS original_cashier_name,
                       r.processor_id, processor.display_name AS processor_name,
                       r.processor_shift_id, r.processor_register_id, r.reason, r.refund_cents,
                       r.currency, r.settlement_method, r.settlement_status, r.created_at
                FROM returns r
                JOIN sales s ON s.tenant_id = r.tenant_id AND s.id = r.sale_id
                JOIN staff_users original_cashier ON original_cashier.id = s.cashier_id
                JOIN staff_users processor ON processor.id = r.processor_id
                WHERE r.tenant_id = ? AND r.id = ?
                """, this::returnView, tenantId(), returnId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("RETURN_NOT_FOUND", "The return was not found."));
    }

    private ReturnView returnView(java.sql.ResultSet rs, int row) throws java.sql.SQLException {
        return new ReturnView(
                rs.getObject("id", UUID.class),
                rs.getObject("sale_id", UUID.class),
                rs.getObject("original_cashier_id", UUID.class),
                rs.getString("original_cashier_name"),
                rs.getObject("processor_id", UUID.class),
                rs.getString("processor_name"),
                rs.getObject("processor_shift_id", UUID.class),
                rs.getObject("processor_register_id", UUID.class),
                rs.getString("reason"),
                rs.getLong("refund_cents"),
                rs.getString("currency"),
                rs.getString("settlement_method"),
                rs.getString("settlement_status"),
                rs.getTimestamp("created_at").toInstant()
        );
    }

    private String hashSale(CompleteSaleCommand command) {
        StringBuilder canonical = new StringBuilder()
                .append(command.branchId()).append('|').append(command.registerId()).append('|')
                .append(command.shiftId()).append('|').append(command.cashReceivedCents());
        command.lines().forEach(line -> canonical.append('|').append(line.productId())
                .append(':').append(line.quantity() == null ? "" : line.quantity().stripTrailingZeros().toPlainString()));
        return sha256(canonical.toString());
    }

    private String hashDelivery(DeliveryCommand command) {
        StringBuilder canonical = new StringBuilder()
                .append(command.branchId()).append('|').append(command.supplierName().trim()).append('|')
                .append(command.reference().trim());
        command.lines().forEach(line -> canonical.append('|').append(line.productId())
                .append(':').append(line.quantity() == null ? "" : line.quantity().stripTrailingZeros().toPlainString())
                .append(':').append(line.unit()).append(':').append(line.unitCostCents()));
        return sha256(canonical.toString());
    }

    private String hashPurchaseOrder(PurchaseOrderCommand command) {
        StringBuilder canonical = new StringBuilder()
                .append(command.branchId()).append('|').append(command.supplierName().trim());
        command.lines().stream()
                .sorted(java.util.Comparator.comparing(line -> line.productId().toString()))
                .forEach(line -> canonical.append('|').append(line.productId())
                        .append(':').append(line.quantity().stripTrailingZeros().toPlainString())
                        .append(':').append(line.unitCostCents() == null ? "" : line.unitCostCents()));
        return sha256(canonical.toString());
    }

    private String hashPurchaseOrderReceipt(UUID orderId, PurchaseOrderReceiptCommand command) {
        StringBuilder canonical = new StringBuilder()
                .append(orderId).append('|').append(command.branchId()).append('|')
                .append(command.supplierReference().trim());
        command.lines().stream()
                .sorted(java.util.Comparator.comparing(line -> line.orderLineId().toString()))
                .forEach(line -> canonical.append('|').append(line.orderLineId())
                        .append(':').append(line.quantity().stripTrailingZeros().toPlainString())
                        .append(':').append(line.unitCostCents()));
        return sha256(canonical.toString());
    }

    private String hashStock(StockCommand command) {
        return sha256(command.branchId() + "|" + command.productId() + "|" + command.movementType() + "|"
                + command.quantity().stripTrailingZeros().toPlainString() + "|" + command.unit() + "|"
                + command.reason().trim());
    }

    private String hashReturn(ReturnCommand command) {
        StringBuilder canonical = new StringBuilder()
                .append(command.branchId()).append('|').append(command.saleId()).append('|')
                .append(command.processorShiftId()).append('|').append(command.reason().trim()).append('|')
                .append(command.cashRefunded());
        command.lines().forEach(line -> canonical.append('|').append(line.saleLineId())
                .append(':').append(line.quantity() == null ? "" : line.quantity().stripTrailingZeros().toPlainString())
                .append(':').append(line.disposition()).append(':').append(line.condition()));
        return sha256(canonical.toString());
    }

    private String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is required by the Java runtime.", exception);
        }
    }

    private String cleanNote(String note) {
        return note == null || note.isBlank() ? null : note.trim();
    }

    private UUID tenantId() {
        return tenantContext.currentTenantId();
    }

    private UUID userId() {
        return tenantContext.currentUserId();
    }

    public record BranchView(UUID id, String name, String slug, String currency, String timezone) {}
    public record RegisterView(UUID id, UUID branchId, String name) {}
    public record ShiftView(
            UUID id, UUID branchId, UUID registerId, UUID cashierId, String status,
            long openingCashCents, Long expectedCashCents, Long countedCashCents, Long varianceCents,
            Instant openedAt, Instant closedAt
    ) {}
    public record OpenShiftCommand(UUID branchId, UUID registerId, long openingCashCents) {}
    public record CloseShiftCommand(long countedCashCents, String note) {}
    public record SaleLineCommand(UUID productId, BigDecimal quantity) {}
    public record CompleteSaleCommand(
            UUID branchId, UUID registerId, UUID shiftId, long cashReceivedCents, List<SaleLineCommand> lines
    ) {}
    public record SaleLineView(
            UUID id, UUID productId, String productName, String sku, BigDecimal quantity, String sellingUnit,
            BigDecimal stockQuantity, String stockUnit, long unitPriceCents, long lineTotalCents,
            BigDecimal returnedQuantity
    ) {}
    public record SaleView(
            UUID id, UUID branchId, UUID registerId, UUID shiftId, UUID cashierId, String currency, String status,
            long subtotalCents, long taxCents, long totalCents, Instant createdAt, List<SaleLineView> lines
    ) {}
    public record ReturnLineCommand(
            UUID saleLineId, BigDecimal quantity, String disposition, String condition
    ) {}
    public record ReturnCommand(
            UUID branchId, UUID saleId, UUID processorShiftId, String reason, boolean cashRefunded,
            List<ReturnLineCommand> lines
    ) {}
    public record ReturnView(
            UUID id, UUID saleId, UUID originalCashierId, String originalCashierName,
            UUID processorId, String processorName, UUID processorShiftId, UUID processorRegisterId,
            String reason, long refundCents, String currency, String settlementMethod,
            String settlementStatus, Instant createdAt
    ) {}
    public record StockCommand(
            UUID branchId, UUID productId, String movementType, BigDecimal quantity, String unit, String reason
    ) {}
    private record StockIdempotency(String idempotencyKey, String requestHash) {}
    public record DeliveryLineCommand(UUID productId, BigDecimal quantity, String unit, long unitCostCents) {}
    public record DeliveryCommand(
            UUID branchId, String supplierName, String reference, List<DeliveryLineCommand> lines
    ) {}
    public record DeliveryLineView(
            UUID productId, String productName, BigDecimal quantity, String unit, long unitCostCents,
            long lineCostCents
    ) {}
    public record DeliveryView(
            UUID id, String supplierName, String reference, Instant receivedAt, long totalCostCents,
            List<DeliveryLineView> lines
    ) {}
    public record PurchaseOrderLineCommand(UUID productId, BigDecimal quantity, Long unitCostCents) {}
    public record PurchaseOrderCommand(
            UUID branchId, String supplierName, List<PurchaseOrderLineCommand> lines
    ) {}
    public record PurchaseOrderReceiptLineCommand(UUID orderLineId, BigDecimal quantity, long unitCostCents) {}
    public record PurchaseOrderReceiptCommand(
            UUID branchId, String supplierReference, List<PurchaseOrderReceiptLineCommand> lines
    ) {}
    public record PurchaseOrderLineView(
            UUID id, UUID productId, String productName, String sku, String stockUnit,
            BigDecimal orderedQuantity, BigDecimal receivedQuantity, Long unitCostCents
    ) {}
    public record PurchaseOrderView(
            UUID id, UUID branchId, String orderNumber, String supplierName, String status,
            Instant createdAt, List<PurchaseOrderLineView> lines
    ) {}
    public record StockView(UUID productId, String productName, BigDecimal quantity, String unit) {}
    public record MovementView(
            UUID id, UUID productId, String productName, UUID actorId, String actorName, String movementType,
            BigDecimal quantity, BigDecimal quantityDelta, String unit, String sourceType, UUID sourceId,
            String reason, Instant createdAt
    ) {}
    public record CashierSales(
            UUID cashierId, String cashierName, long salesBeforeReturnsCents, long returnsCents, long saleCount
    ) {}
    public record SalesReport(
            String currency, long salesBeforeReturnsCents, long returnsCents, long netSalesCents,
            long saleCount, List<CashierSales> cashiers
    ) {}

    private record BranchRules(String currency, String timezone, boolean taxEnabled) {}
    private record ShiftRow(
            UUID id, UUID branchId, UUID registerId, UUID cashierId, String status, long openingCashCents
    ) {}
    private record SaleIdempotency(UUID saleId, String requestHash) {}
    private record ReturnIdempotency(UUID returnId, String requestHash) {}
    private record ProductRow(
            UUID id, String name, String sku, String sellingUnit, String stockUnit, long priceCents,
            BigDecimal conversionFactor, int quantityPrecision
    ) {}
    private record PreparedSaleLine(ProductRow product, BigDecimal quantity, BigDecimal stockQuantity, long lineTotalCents) {}
    private record SaleHead(UUID id, UUID cashierId, String currency) {}
    private record SaleLineRow(
            UUID id, UUID productId, BigDecimal quantity, BigDecimal returnedQuantity, BigDecimal stockQuantity,
            String stockUnit, long lineTotalCents, int quantityPrecision
    ) {}
    private record PreparedReturnLine(SaleLineRow original, ReturnLineCommand command, long refundCents) {}
    private record PreparedDeliveryLine(
            ProductRow product, DeliveryLineCommand command, BigDecimal currentBalance, long lineCostCents
    ) {}
    private record PurchaseOrderIdempotency(UUID orderId, String requestHash) {}
    private record PurchaseOrderReceiptIdempotency(UUID deliveryId, UUID orderId, String requestHash) {}
    private record PurchaseOrderHeader(
            UUID id, UUID branchId, String orderNumber, String supplierName, String status, Instant createdAt
    ) {}
    private record PurchaseOrderLineRow(
            UUID id, UUID productId, String productName, String sku, String stockUnit,
            BigDecimal orderedQuantity, BigDecimal receivedQuantity, Long expectedUnitCostCents
    ) {}
    private record PreparedPurchaseOrderReceiptLine(
            PurchaseOrderLineRow orderLine, ProductRow product, PurchaseOrderReceiptLineCommand command,
            long lineCostCents
    ) {}
    private record DeliveryHeader(UUID id, String supplierName, String reference, Instant receivedAt) {}
    private record SaleHeader(
            UUID id, UUID branchId, UUID registerId, UUID shiftId, UUID cashierId, String currency, String status,
            long subtotalCents, long taxCents, long totalCents, Instant createdAt
    ) {}
}
