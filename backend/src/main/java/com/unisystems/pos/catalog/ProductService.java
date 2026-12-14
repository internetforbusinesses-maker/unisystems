package com.unisystems.pos.catalog;

import com.unisystems.pos.tenant.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ProductService {
    private final ProductRepository productRepository;
    private final TenantContext tenantContext;

    public ProductService(ProductRepository productRepository, TenantContext tenantContext) {
        this.productRepository = productRepository;
        this.tenantContext = tenantContext;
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
        UUID tenantId = tenantContext.currentTenantId();
        String sku = request.sku().trim();
        String barcode = request.barcode() == null || request.barcode().isBlank()
                ? null
                : request.barcode().trim();
        if (productRepository.existsByTenantIdAndSkuIgnoreCase(tenantId, sku)) {
            throw new CatalogConflictException("A product with this SKU already exists in this business.");
        }
        if (barcode != null && productRepository.existsByTenantIdAndBarcode(tenantId, barcode)) {
            throw new CatalogConflictException("A product with this barcode already exists in this business.");
        }

        ProductEntity product = new ProductEntity(
                UUID.randomUUID(),
                tenantId,
                request.name().trim(),
                sku,
                barcode,
                request.category() == null || request.category().isBlank()
                        ? null
                        : request.category().trim(),
                request.sellingUnit().trim().toLowerCase(Locale.ROOT),
                request.stockUnit().trim().toLowerCase(Locale.ROOT),
                request.priceCents()
        );
        return ProductController.ProductResponse.from(productRepository.save(product));
    }
}
