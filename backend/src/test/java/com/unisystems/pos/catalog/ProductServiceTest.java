package com.unisystems.pos.catalog;

import com.unisystems.pos.tenant.TenantContext;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {
    @Mock
    private ProductRepository productRepository;

    @Mock
    private TenantContext tenantContext;

    @InjectMocks
    private ProductService productService;

    @Test
    void searchesOnlyWithinAuthenticatedTenant() {
        UUID tenantId = UUID.randomUUID();
        when(tenantContext.currentTenantId()).thenReturn(tenantId);
        when(productRepository.findActiveForTenant(tenantId, "apple")).thenReturn(List.of());

        assertEquals(List.of(), productService.findActive(" apple "));

        verify(productRepository).findActiveForTenant(tenantId, "apple");
    }

    @Test
    void productCreationUsesAuthenticatedTenantInsteadOfRequestInput() {
        UUID tenantId = UUID.randomUUID();
        when(tenantContext.currentTenantId()).thenReturn(tenantId);
        when(productRepository.existsByTenantIdAndSkuIgnoreCase(tenantId, "SKU-1")).thenReturn(false);
        when(productRepository.save(any(ProductEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ProductController.ProductResponse response = productService.create(new ProductController.CreateProductRequest(
                " Apple ",
                " SKU-1 ",
                " 12345 ",
                " Fruit ",
                " Each ",
                " Each ",
                250
        ));

        assertEquals("Apple", response.name());
        assertEquals("SKU-1", response.sku());
        assertEquals(250, response.priceCents());
        verify(productRepository).existsByTenantIdAndSkuIgnoreCase(tenantId, "SKU-1");
    }
}
