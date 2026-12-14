package com.unisystems.pos.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<ProductEntity, UUID> {
    @Query("""
            select product from ProductEntity product
            where product.tenantId = :tenantId
              and product.active = true
              and (
                :query is null
                or lower(product.name) like lower(concat('%', :query, '%'))
                or lower(product.sku) like lower(concat('%', :query, '%'))
                or product.barcode = :query
              )
            order by product.name
            """)
    List<ProductEntity> findActiveForTenant(
            @Param("tenantId") UUID tenantId,
            @Param("query") String query
    );

    boolean existsByTenantIdAndSkuIgnoreCase(UUID tenantId, String sku);
    boolean existsByTenantIdAndBarcode(UUID tenantId, String barcode);
    boolean existsByTenantIdAndSkuIgnoreCaseAndIdNot(UUID tenantId, String sku, UUID id);
    boolean existsByTenantIdAndBarcodeAndIdNot(UUID tenantId, String barcode, UUID id);
    java.util.Optional<ProductEntity> findByIdAndTenantId(UUID id, UUID tenantId);
}
