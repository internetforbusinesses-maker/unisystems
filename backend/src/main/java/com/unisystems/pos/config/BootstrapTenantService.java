package com.unisystems.pos.config;

import com.unisystems.pos.business.BranchEntity;
import com.unisystems.pos.security.StaffUserEntity;
import com.unisystems.pos.security.StaffUserRepository;
import com.unisystems.pos.tenant.TenantEntity;
import com.unisystems.pos.tenant.TenantMembershipEntity;
import com.unisystems.pos.tenant.TenantMembershipRepository;
import com.unisystems.pos.tenant.TenantRepository;
import com.unisystems.pos.tenant.TenantRole;
import jakarta.persistence.EntityManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;
import java.time.ZoneId;

@Service
public class BootstrapTenantService {
    private final TenantRepository tenantRepository;
    private final StaffUserRepository staffUserRepository;
    private final TenantMembershipRepository membershipRepository;
    private final PasswordEncoder passwordEncoder;
    private final EntityManager entityManager;

    public BootstrapTenantService(
            TenantRepository tenantRepository,
            StaffUserRepository staffUserRepository,
            TenantMembershipRepository membershipRepository,
            PasswordEncoder passwordEncoder,
            EntityManager entityManager
    ) {
        this.tenantRepository = tenantRepository;
        this.staffUserRepository = staffUserRepository;
        this.membershipRepository = membershipRepository;
        this.passwordEncoder = passwordEncoder;
        this.entityManager = entityManager;
    }

    @Transactional
    public void createInitialTenant(
            String tenantName,
            String tenantSlug,
            String branchName,
            String branchTimezone,
            String branchCurrency,
            String adminName,
            String adminEmail,
            String adminPassword
    ) {
        String normalizedSlug = tenantSlug.toLowerCase(Locale.ROOT);
        if (!normalizedSlug.matches("[a-z0-9]+(?:-[a-z0-9]+)*")) {
            throw new IllegalStateException("The bootstrap tenant slug must contain lowercase letters, numbers, and hyphens.");
        }
        if (adminPassword.length() < 12) {
            throw new IllegalStateException("The bootstrap administrator password must be at least 12 characters.");
        }
        ZoneId.of(branchTimezone);
        if (!branchCurrency.matches("[A-Z]{3}")) {
            throw new IllegalStateException("The bootstrap branch currency must be a three-letter uppercase code.");
        }
        if (tenantRepository.findBySlug(normalizedSlug).isPresent()) {
            return;
        }
        if (tenantRepository.count() > 0) {
            throw new IllegalStateException(
                    "Initial tenant bootstrap is only allowed before the first tenant exists."
            );
        }

        String normalizedEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
        if (!normalizedEmail.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) {
            throw new IllegalStateException("The bootstrap administrator email is invalid.");
        }
        if (staffUserRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new IllegalStateException("The bootstrap administrator email is already in use.");
        }

        UUID tenantId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID registerId = UUID.randomUUID();
        TenantEntity tenant = tenantRepository.save(new TenantEntity(tenantId, tenantName.trim(), normalizedSlug));
        entityManager.flush();
        entityManager.persist(new BranchEntity(
                branchId,
                tenant.getId(),
                branchName.trim(),
                "main",
                branchTimezone,
                branchCurrency
        ));
        staffUserRepository.save(new StaffUserEntity(
                userId,
                normalizedEmail,
                adminName.trim(),
                passwordEncoder.encode(adminPassword)
        ));
        membershipRepository.save(new TenantMembershipEntity(
                UUID.randomUUID(),
                tenantId,
                userId,
                TenantRole.ADMIN
        ));
        entityManager.flush();
        entityManager.createNativeQuery("""
                INSERT INTO branch_memberships (tenant_id, branch_id, user_id)
                VALUES (:tenantId, :branchId, :userId)
                """)
                .setParameter("tenantId", tenantId)
                .setParameter("branchId", branchId)
                .setParameter("userId", userId)
                .executeUpdate();
        entityManager.createNativeQuery("""
                INSERT INTO registers (id, tenant_id, branch_id, name)
                VALUES (:registerId, :tenantId, :branchId, 'Main Register')
                """)
                .setParameter("registerId", registerId)
                .setParameter("tenantId", tenantId)
                .setParameter("branchId", branchId)
                .executeUpdate();
    }
}
