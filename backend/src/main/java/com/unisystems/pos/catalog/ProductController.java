package com.unisystems.pos.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1/products")
@Validated
public class ProductController {
    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    public List<ProductResponse> list(@RequestParam(required = false) @Size(max = 120) String query) {
        return productService.findActive(query);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ProductResponse create(@Valid @RequestBody CreateProductRequest request) {
        return productService.create(request);
    }

    @PutMapping("/{productId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ProductResponse update(
            @PathVariable UUID productId,
            @Valid @RequestBody CreateProductRequest request
    ) {
        return productService.update(productId, request);
    }

    @PatchMapping("/{productId}/active")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ProductResponse setActive(
            @PathVariable UUID productId,
            @Valid @RequestBody SetProductActiveRequest request
    ) {
        return productService.setActive(productId, request.active());
    }

    public record SetProductActiveRequest(boolean active) {}

    public record CreateProductRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 80) String sku,
            @Size(max = 80) String barcode,
            @Size(max = 80) String category,
            @NotBlank @Size(max = 32) String sellingUnit,
            @NotBlank @Size(max = 32) String stockUnit,
            @PositiveOrZero long priceCents,
            @DecimalMin(value = "0.000001") BigDecimal sellingToStockFactor,
            @Min(0) @Max(6) Integer quantityPrecision,
            @Size(max = 40) String taxCategory,
            @DecimalMin(value = "0.0") BigDecimal reorderLevel
    ) {
    }

    public record ProductResponse(
            UUID id,
            String name,
            String sku,
            String barcode,
            String category,
            String sellingUnit,
            String stockUnit,
            long priceCents,
            BigDecimal sellingToStockFactor,
            int quantityPrecision,
            String taxCategory,
            BigDecimal reorderLevel,
            boolean active
    ) {
        static ProductResponse from(ProductEntity product) {
            return new ProductResponse(
                    product.getId(),
                    product.getName(),
                    product.getSku(),
                    product.getBarcode(),
                    product.getCategory(),
                    product.getSellingUnit(),
                    product.getStockUnit(),
                    product.getPriceCents(),
                    product.getSellingToStockFactor(),
                    product.getQuantityPrecision(),
                    product.getTaxCategory(),
                    product.getReorderLevel(),
                    product.isActive()
            );
        }
    }
}
