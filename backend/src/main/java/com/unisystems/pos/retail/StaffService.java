package com.unisystems.pos.retail;

import com.unisystems.pos.shared.RetailRuleException;
import com.unisystems.pos.tenant.TenantContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class StaffService {
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final TenantContext tenantContext;

    public StaffService(JdbcTemplate jdbc, PasswordEncoder passwordEncoder, TenantContext tenantContext) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.tenantContext = tenantContext;
    }

    @Transactional(readOnly = true)
    public List<StaffView> list(UUID branchId) {
        tenantContext.requireManager();
        UUID tenantId = tenantContext.currentTenantId();
        requireBranch(branchId);
        return jdbc.query("""
                SELECT u.id, u.email, u.display_name, m.role, m.active
                FROM tenant_memberships m
                JOIN staff_users u ON u.id = m.user_id
                WHERE m.tenant_id = ? AND (
                    m.active = FALSE OR EXISTS (
                        SELECT 1 FROM branch_memberships bm
                        WHERE bm.tenant_id = m.tenant_id AND bm.user_id = m.user_id AND bm.branch_id = ?
                    )
                )
                ORDER BY u.display_name
                """, (rs, row) -> new StaffView(
                rs.getObject("id", UUID.class),
                rs.getString("email"),
                rs.getString("display_name"),
                rs.getString("role"),
                rs.getBoolean("active")
        ), tenantId, branchId);
    }

    @Transactional
    public StaffView create(CreateStaffCommand command) {
        tenantContext.requireAdministrator();
        UUID tenantId = tenantContext.currentTenantId();
        String normalizedEmail = command.email().trim().toLowerCase(Locale.ROOT);
        if (jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM staff_users WHERE lower(email) = ?)",
                Boolean.class, normalizedEmail)) {
            throw RetailRuleException.conflict(
                    "EMAIL_ALREADY_REGISTERED", "This email already has an account; cross-tenant invitations are not enabled."
            );
        }
        if (command.password() == null || command.password().length() < 12) {
            throw RetailRuleException.badRequest(
                    "WEAK_INITIAL_PASSWORD", "Initial password must contain at least 12 characters."
            );
        }
        validateRole(command.role());
        List<UUID> branchIds = validatedBranches(command.branchIds(), tenantId);
        if (branchIds.isEmpty()) {
            throw RetailRuleException.badRequest("BRANCH_ASSIGNMENT_REQUIRED", "Assign the new staff member to at least one branch.");
        }

        UUID userId = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO staff_users (id, email, display_name, password_hash, active)
                VALUES (?, ?, ?, ?, TRUE)
                """, userId, normalizedEmail, command.displayName().trim(), passwordEncoder.encode(command.password()));
        jdbc.update("""
                INSERT INTO tenant_memberships (id, tenant_id, user_id, role, active)
                VALUES (?, ?, ?, ?, TRUE)
                """, UUID.randomUUID(), tenantId, userId, command.role());
        for (UUID branchId : branchIds) {
            jdbc.update("""
                    INSERT INTO branch_memberships (tenant_id, branch_id, user_id)
                    VALUES (?, ?, ?)
                    """, tenantId, branchId, userId);
            audit(tenantId, branchId, "STAFF_CREATED", userId, "role=" + command.role());
        }
        return new StaffView(userId, normalizedEmail, command.displayName().trim(), command.role(), true);
    }

    @Transactional
    public StaffView update(UUID userId, UpdateStaffCommand command) {
        tenantContext.requireAdministrator();
        UUID tenantId = tenantContext.currentTenantId();
        StaffMembership membership = jdbc.query("""
                SELECT role, active FROM tenant_memberships
                WHERE tenant_id = ? AND user_id = ?
                """, (rs, row) -> new StaffMembership(rs.getString("role"), rs.getBoolean("active")),
                tenantId, userId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("STAFF_NOT_FOUND", "The staff member was not found."));
        validateRole(command.role());
        List<UUID> branchIds = command.active() ? validatedBranches(command.branchIds(), tenantId) : List.of();
        if (command.active() && branchIds.isEmpty()) {
            throw RetailRuleException.badRequest("BRANCH_ASSIGNMENT_REQUIRED", "An active staff member needs at least one branch.");
        }
        if (membership.active() && "ADMIN".equals(membership.role())
                && (!command.active() || !"ADMIN".equals(command.role()))) {
            Long activeAdmins = jdbc.queryForObject("""
                    SELECT COUNT(*) FROM tenant_memberships
                    WHERE tenant_id = ? AND role = 'ADMIN' AND active = TRUE
                    """, Long.class, tenantId);
            if (activeAdmins != null && activeAdmins <= 1) {
                throw RetailRuleException.conflict(
                        "LAST_ADMIN_REQUIRED", "The tenant must retain at least one active administrator."
                );
            }
        }
        jdbc.update("""
                UPDATE tenant_memberships SET role = ?, active = ?
                WHERE tenant_id = ? AND user_id = ?
                """, command.role(), command.active(), tenantId, userId);
        jdbc.update("DELETE FROM branch_memberships WHERE tenant_id = ? AND user_id = ?", tenantId, userId);
        for (UUID branchId : branchIds) {
            jdbc.update("""
                    INSERT INTO branch_memberships (tenant_id, branch_id, user_id)
                    VALUES (?, ?, ?)
                    """, tenantId, branchId, userId);
            audit(tenantId, branchId, "STAFF_ACCESS_UPDATED", userId,
                    "role=" + command.role() + ";active=" + command.active());
        }
        return jdbc.query("""
                SELECT u.id, u.email, u.display_name, m.role, m.active
                FROM staff_users u
                JOIN tenant_memberships m ON m.user_id = u.id
                WHERE m.tenant_id = ? AND u.id = ?
                """, (rs, row) -> new StaffView(
                rs.getObject("id", UUID.class), rs.getString("email"), rs.getString("display_name"),
                rs.getString("role"), rs.getBoolean("active")
        ), tenantId, userId).stream().findFirst()
                .orElseThrow(() -> RetailRuleException.notFound("STAFF_NOT_FOUND", "The staff member was not found."));
    }

    private List<UUID> validatedBranches(List<UUID> requested, UUID tenantId) {
        if (requested == null) return List.of();
        Set<UUID> distinct = new HashSet<>(requested);
        if (distinct.size() != requested.size() || distinct.size() > 100) {
            throw RetailRuleException.badRequest("INVALID_BRANCH_ASSIGNMENT", "Branch assignments must be unique and limited to 100.");
        }
        List<UUID> valid = jdbc.query("""
                SELECT id FROM branches
                WHERE tenant_id = ? AND active = TRUE
                """, (rs, row) -> rs.getObject("id", UUID.class), tenantId);
        if (!valid.containsAll(distinct)) {
            throw RetailRuleException.badRequest(
                    "INVALID_BRANCH_ASSIGNMENT", "One or more selected branches are unavailable in this business."
            );
        }
        return new ArrayList<>(distinct);
    }

    private void validateRole(String role) {
        if (!Set.of("ADMIN", "MANAGER", "CASHIER").contains(role)) {
            throw RetailRuleException.badRequest("INVALID_STAFF_ROLE", "Staff role is invalid.");
        }
    }

    private void requireBranch(UUID branchId) {
        Boolean allowed = jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM branch_memberships
                    WHERE tenant_id = ? AND branch_id = ? AND user_id = ?
                )
                """, Boolean.class, tenantContext.currentTenantId(), branchId, tenantContext.currentUserId());
        if (!Boolean.TRUE.equals(allowed)) {
            throw RetailRuleException.forbidden("BRANCH_ACCESS_DENIED", "You do not have access to this branch.");
        }
    }

    private void audit(UUID tenantId, UUID branchId, String action, UUID entityId, String details) {
        jdbc.update("""
                INSERT INTO audit_events (id, tenant_id, branch_id, actor_id, action, entity_type, entity_id, details)
                VALUES (?, ?, ?, ?, ?, 'STAFF_USER', ?, ?)
                """, UUID.randomUUID(), tenantId, branchId, tenantContext.currentUserId(), action, entityId, details);
    }

    public record CreateStaffCommand(
            String email, String displayName, String password, String role, List<UUID> branchIds
    ) {}
    public record UpdateStaffCommand(String role, boolean active, List<UUID> branchIds) {}
    public record StaffView(UUID id, String email, String displayName, String role, boolean active) {}
    private record StaffMembership(String role, boolean active) {}
}
