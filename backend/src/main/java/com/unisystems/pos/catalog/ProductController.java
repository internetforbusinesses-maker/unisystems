package com.unisystems.pos.catalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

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

    public record CreateProductRequest(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 80) String sku,
            @Size(max = 80) String barcode,
            @Size(max = 80) String category,
            @NotBlank @Size(max = 32) String sellingUnit,
            @NotBlank @Size(max = 32) String stockUnit,
            @PositiveOrZero long priceCents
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
                    product.isActive()
            );
        }
    }
}
