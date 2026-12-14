package com.unisystems.pos.catalog;

import com.unisystems.pos.tenant.TenantContext;
import com.unisystems.pos.shared.RetailRuleException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ProductService {
    private final ProductRepository productRepository;
    private final TenantContext tenantContext;
    private final JdbcTemplate jdbcTemplate;

    public ProductService(
            ProductRepository productRepository,
            TenantContext tenantContext,
            JdbcTemplate jdbcTemplate
    ) {
        this.productRepository = productRepository;
        this.tenantContext = tenantContext;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<ProductController.ProductResponse> findActive(String query) {
        UUID tenantId = tenantContext.currentTenantId();
        String normalizedQuery = query == null || query.isBlank() ? null : query.trim();
        return productRepository.findActiveForTenant(tenantId, normalizedQuery)
                .stream()
                .map(ProductController.ProductResponse::from)
                .toList();
    }

    @Transactional
    public ProductController.ProductResponse create(ProductController.CreateProductRequest request) {
        tenantContext.requireManager();
        UUID tenantId = tenantContext.currentTenantId();
        ProductDetails details = productDetails(request);
        String sku = details.sku();
        String barcode = details.barcode();
        if (productRepository.existsByTenantIdAndSkuIgnoreCase(tenantId, sku)) {
            throw new CatalogConflictException("A product with this SKU already exists in this business.");
        }
        if (barcode != null && productRepository.existsByTenantIdAndBarcode(tenantId, barcode)) {
            throw new CatalogConflictException("A product with this barcode already exists in this business.");
        }
        ProductEntity product = new ProductEntity(
                UUID.randomUUID(),
                tenantId,
                details.name(),
                details.sku(),
                details.barcode(),
                details.category(),
                details.sellingUnit(),
                details.stockUnit(),
                request.priceCents(),
                details.conversionFactor(),
                details.precision(),
                details.taxCategory(),
                details.reorderLevel()
        );
        ProductEntity saved = productRepository.saveAndFlush(product);
        jdbcTemplate.update("""
                INSERT INTO stock_balances (tenant_id, branch_id, product_id)
                SELECT ?, id, ? FROM branches WHERE tenant_id = ?
                """, tenantId, saved.getId(), tenantId);
        return ProductController.ProductResponse.from(saved);
    }

    @Transactional
    public ProductController.ProductResponse update(
            UUID productId,
            ProductController.CreateProductRequest request
    ) {
        tenantContext.requireManager();
        UUID tenantId = tenantContext.currentTenantId();
        ProductEntity product = productRepository.findByIdAndTenantId(productId, tenantId)
                .orElseThrow(() -> RetailRuleException.notFound("PRODUCT_NOT_FOUND", "The product was not found."));
        ProductDetails details = productDetails(request);
        if (productRepository.existsByTenantIdAndSkuIgnoreCaseAndIdNot(tenantId, details.sku(), productId)) {
            throw new CatalogConflictException("A product with this SKU already exists in this business.");
        }
        if (details.barcode() != null
                && productRepository.existsByTenantIdAndBarcodeAndIdNot(tenantId, details.barcode(), productId)) {
            throw new CatalogConflictException("A product with this barcode already exists in this business.");
        }
        if (!product.getStockUnit().equals(details.stockUnit())) {
            BigDecimal onHand = jdbcTemplate.queryForObject("""
                    SELECT COALESCE(MAX(quantity), 0) FROM stock_balances
                    WHERE tenant_id = ? AND product_id = ?
                    """, BigDecimal.class, tenantId, productId);
            if (onHand != null && onHand.signum() > 0) {
                throw RetailRuleException.conflict(
                        "PRODUCT_STOCK_UNIT_IN_USE",
                        "Stock unit cannot change while the product has stock on hand."
                );
            }
        }
        product.updateDetails(
                details.name(), details.sku(), details.barcode(), details.category(), details.sellingUnit(),
                details.stockUnit(), request.priceCents(), details.conversionFactor(), details.precision(),
                details.taxCategory(), details.reorderLevel()
        );
        return ProductController.ProductResponse.from(productRepository.saveAndFlush(product));
    }

    @Transactional
    public ProductController.ProductResponse setActive(UUID productId, boolean active) {
        tenantContext.requireManager();
        UUID tenantId = tenantContext.currentTenantId();
        ProductEntity product = productRepository.findByIdAndTenantId(productId, tenantId)
                .orElseThrow(() -> RetailRuleException.notFound("PRODUCT_NOT_FOUND", "The product was not found."));
        product.setActive(active);
        return ProductController.ProductResponse.from(productRepository.saveAndFlush(product));
    }

    private ProductDetails productDetails(ProductController.CreateProductRequest request) {
        int precision = request.quantityPrecision() == null ? 3 : request.quantityPrecision();
        if (precision > 6) {
            throw RetailRuleException.badRequest(
                    "INVALID_QUANTITY_PRECISION",
                    "Quantity precision must be between zero and six decimal places."
            );
        }
        String sellingUnit = request.sellingUnit().trim().toLowerCase(Locale.ROOT);
        String stockUnit = request.stockUnit().trim().toLowerCase(Locale.ROOT);
        BigDecimal factor = request.sellingToStockFactor();
        if (sellingUnit.equals(stockUnit) && factor == null) factor = BigDecimal.ONE;
        return new ProductDetails(
                request.name().trim(),
                request.sku().trim(),
                request.barcode() == null || request.barcode().isBlank() ? null : request.barcode().trim(),
                request.category() == null || request.category().isBlank() ? null : request.category().trim(),
                sellingUnit,
                stockUnit,
                factor,
                (short) precision,
                request.taxCategory() == null || request.taxCategory().isBlank()
                        ? null : request.taxCategory().trim(),
                request.reorderLevel()
        );
    }

    private record ProductDetails(
            String name, String sku, String barcode, String category, String sellingUnit, String stockUnit,
            BigDecimal conversionFactor, short precision, String taxCategory, BigDecimal reorderLevel
    ) {}
}
