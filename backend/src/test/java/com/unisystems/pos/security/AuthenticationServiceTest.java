package com.unisystems.pos.security;

import com.unisystems.pos.tenant.TenantEntity;
import com.unisystems.pos.tenant.TenantMembershipEntity;
import com.unisystems.pos.tenant.TenantMembershipRepository;
import com.unisystems.pos.tenant.TenantRepository;
import com.unisystems.pos.tenant.TenantRole;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthenticationServiceTest {
    @Mock
    private StaffUserRepository staffUserRepository;

    @Mock
    private TenantRepository tenantRepository;

    @Mock
    private TenantMembershipRepository membershipRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtTokenService jwtTokenService;

    @InjectMocks
    private AuthenticationService authenticationService;

    @Test
    void issuesATenantBoundTokenOnlyForAnActiveMembership() {
        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();
        StaffUserEntity user = new StaffUserEntity(userId, "cashier@example.test", "Cashier", "hash");
        TenantEntity tenant = new TenantEntity(tenantId, "Retailer", "retailer");
        TenantMembershipEntity membership = new TenantMembershipEntity(
                UUID.randomUUID(),
                tenantId,
                userId,
                TenantRole.CASHIER
        );
        when(staffUserRepository.findByEmailIgnoreCase("cashier@example.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct-password", "hash")).thenReturn(true);
        when(tenantRepository.findBySlug("retailer")).thenReturn(Optional.of(tenant));
        when(membershipRepository.findByTenantIdAndUserIdAndActiveTrue(tenantId, userId))
                .thenReturn(Optional.of(membership));
        when(jwtTokenService.issue(user, tenant, TenantRole.CASHIER))
                .thenReturn(new JwtTokenService.IssuedToken("signed-token", 1800));

        AuthenticationService.LoginResult result = authenticationService.authenticate(
                "cashier@example.test",
                "correct-password",
                " Retailer "
        );

        assertEquals("signed-token", result.accessToken());
        assertEquals("retailer", result.tenantSlug());
        assertEquals("CASHIER", result.role());
        verify(jwtTokenService).issue(user, tenant, TenantRole.CASHIER);
    }

    @Test
    void rejectsAValidPasswordForATenantWithoutMembership() {
        UUID userId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();
        StaffUserEntity user = new StaffUserEntity(userId, "cashier@example.test", "Cashier", "hash");
        TenantEntity tenant = new TenantEntity(tenantId, "Other Retailer", "other-retailer");
        when(staffUserRepository.findByEmailIgnoreCase("cashier@example.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("correct-password", "hash")).thenReturn(true);
        when(tenantRepository.findBySlug("other-retailer")).thenReturn(Optional.of(tenant));
        when(membershipRepository.findByTenantIdAndUserIdAndActiveTrue(tenantId, userId))
                .thenReturn(Optional.empty());

        assertThrows(BadCredentialsException.class, () -> authenticationService.authenticate(
                "cashier@example.test",
                "correct-password",
                "other-retailer"
        ));
        verify(jwtTokenService, never()).issue(user, tenant, TenantRole.CASHIER);
    }
}
