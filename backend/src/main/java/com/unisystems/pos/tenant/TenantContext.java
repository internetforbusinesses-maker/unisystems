package com.unisystems.pos.tenant;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.UUID;

@Component
public class TenantContext {
    private final JdbcTemplate jdbcTemplate;

    public TenantContext(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public UUID currentTenantId() {
        String tenantId = currentToken().getToken().getClaimAsString("tenant_id");
        if (tenantId == null) {
            throw new IllegalStateException("An authenticated tenant context is required.");
        }
        UUID parsedTenantId = UUID.fromString(tenantId);
        activeMembership(parsedTenantId, currentUserId());
        return parsedTenantId;
    }

    public UUID currentUserId() {
        return UUID.fromString(currentToken().getToken().getSubject());
    }

    public String currentRole() {
        return activeMembership(currentTenantId(), currentUserId());
    }

    public void requireManager() {
        String role = currentRole();
        if (!"ADMIN".equals(role) && !"MANAGER".equals(role)) {
            throw new AccessDeniedException("Manager or administrator permission is required.");
        }
    }

    public void requireAdministrator() {
        if (!"ADMIN".equals(currentRole())) {
            throw new AccessDeniedException("Administrator permission is required.");
        }
    }

    private String activeMembership(UUID tenantId, UUID userId) {
        String role = jdbcTemplate.query("""
                SELECT role FROM tenant_memberships
                WHERE tenant_id = ? AND user_id = ? AND active = TRUE
                """, (rs, row) -> rs.getString("role"), tenantId, userId).stream()
                .findFirst()
                .orElseThrow(() -> new AccessDeniedException("This tenant membership is no longer active."));
        return role;
    }

    private JwtAuthenticationToken currentToken() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken jwtAuthentication)) {
            throw new IllegalStateException("An authenticated tenant context is required.");
        }
        return jwtAuthentication;
    }
}
