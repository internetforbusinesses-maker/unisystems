package com.unisystems.pos.tenant;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TenantMembershipRepository extends JpaRepository<TenantMembershipEntity, UUID> {
    Optional<TenantMembershipEntity> findByTenantIdAndUserIdAndActiveTrue(UUID tenantId, UUID userId);
    boolean existsByTenantIdAndUserId(UUID tenantId, UUID userId);
}
