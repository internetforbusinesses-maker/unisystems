package com.unisystems.pos.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "products")
public class ProductEntity {
    @Id
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(nullable = false, length = 80)
    private String sku;

    @Column(length = 80)
    private String barcode;

    @Column(length = 80)
    private String category;

    @Column(name = "selling_unit", nullable = false, length = 32)
    private String sellingUnit;

    @Column(name = "stock_unit", nullable = false, length = 32)
    private String stockUnit;

    @Column(name = "price_cents", nullable = false)
    private long priceCents;

    @Column(name = "selling_to_stock_factor", precision = 18, scale = 6)
    private BigDecimal sellingToStockFactor;

    @Column(name = "quantity_precision", nullable = false)
    private short quantityPrecision;

    @Column(name = "tax_category", length = 40)
    private String taxCategory;

    @Column(name = "reorder_level", precision = 18, scale = 6)
    private BigDecimal reorderLevel;

    @Column(nullable = false)
    private boolean active;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ProductEntity() {
    }

    public ProductEntity(
            UUID id,
            UUID tenantId,
            String name,
            String sku,
            String barcode,
            String category,
            String sellingUnit,
            String stockUnit,
            long priceCents
    ) {
        this(id, tenantId, name, sku, barcode, category, sellingUnit, stockUnit, priceCents,
                null, (short) 3, null, null);
    }

    public ProductEntity(
            UUID id,
            UUID tenantId,
            String name,
            String sku,
            String barcode,
            String category,
            String sellingUnit,
            String stockUnit,
            long priceCents,
            BigDecimal sellingToStockFactor,
            short quantityPrecision,
            String taxCategory,
            BigDecimal reorderLevel
    ) {
        this.id = id;
        this.tenantId = tenantId;
        this.name = name;
        this.sku = sku;
        this.barcode = barcode;
        this.category = category;
        this.sellingUnit = sellingUnit;
        this.stockUnit = stockUnit;
        this.priceCents = priceCents;
        this.sellingToStockFactor = sellingToStockFactor;
        this.quantityPrecision = quantityPrecision;
        this.taxCategory = taxCategory;
        this.reorderLevel = reorderLevel;
        this.active = true;
        this.createdAt = Instant.now();
        this.updatedAt = this.createdAt;
    }

    @PreUpdate
    void updateTimestamp() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public String getSku() { return sku; }
    public String getBarcode() { return barcode; }
    public String getCategory() { return category; }
    public String getSellingUnit() { return sellingUnit; }
    public String getStockUnit() { return stockUnit; }
    public long getPriceCents() { return priceCents; }
    public BigDecimal getSellingToStockFactor() { return sellingToStockFactor; }
    public short getQuantityPrecision() { return quantityPrecision; }
    public String getTaxCategory() { return taxCategory; }
    public BigDecimal getReorderLevel() { return reorderLevel; }
    public boolean isActive() { return active; }

    public void updateDetails(
            String name,
            String sku,
            String barcode,
            String category,
            String sellingUnit,
            String stockUnit,
            long priceCents,
            BigDecimal sellingToStockFactor,
            short quantityPrecision,
            String taxCategory,
            BigDecimal reorderLevel
    ) {
        this.name = name;
        this.sku = sku;
        this.barcode = barcode;
        this.category = category;
        this.sellingUnit = sellingUnit;
        this.stockUnit = stockUnit;
        this.priceCents = priceCents;
        this.sellingToStockFactor = sellingToStockFactor;
        this.quantityPrecision = quantityPrecision;
        this.taxCategory = taxCategory;
        this.reorderLevel = reorderLevel;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
