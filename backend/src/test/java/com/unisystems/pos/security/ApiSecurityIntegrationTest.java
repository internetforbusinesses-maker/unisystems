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
}
