package com.unisystems.pos.security;

import com.unisystems.pos.tenant.TenantEntity;
import com.unisystems.pos.tenant.TenantMembershipEntity;
import com.unisystems.pos.tenant.TenantMembershipRepository;
import com.unisystems.pos.tenant.TenantRepository;
import com.unisystems.pos.shared.RetailRuleException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class AuthenticationService {
    private final StaffUserRepository staffUserRepository;
    private final TenantRepository tenantRepository;
    private final TenantMembershipRepository membershipRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final String unknownUserPasswordHash;

    public AuthenticationService(
            StaffUserRepository staffUserRepository,
            TenantRepository tenantRepository,
            TenantMembershipRepository membershipRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenService jwtTokenService
    ) {
        this.staffUserRepository = staffUserRepository;
        this.tenantRepository = tenantRepository;
        this.membershipRepository = membershipRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenService = jwtTokenService;
        this.unknownUserPasswordHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public LoginResult authenticate(String email, String password, String tenantSlug) {
        Optional<StaffUserEntity> foundUser = staffUserRepository.findByEmailIgnoreCase(email.trim());
        String passwordHash = foundUser.map(StaffUserEntity::getPasswordHash).orElse(unknownUserPasswordHash);
        boolean passwordMatches = passwordEncoder.matches(password, passwordHash);
        if (foundUser.isEmpty() || !foundUser.get().isActive() || !passwordMatches) {
            throw invalidCredentials();
        }
        StaffUserEntity user = foundUser.get();

        TenantEntity tenant = tenantRepository.findBySlug(tenantSlug.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(AuthenticationService::invalidCredentials);
        TenantMembershipEntity membership = membershipRepository
                .findByTenantIdAndUserIdAndActiveTrue(tenant.getId(), user.getId())
                .orElseThrow(AuthenticationService::invalidCredentials);
        JwtTokenService.IssuedToken token = jwtTokenService.issue(user, tenant, membership.getRole());
        return new LoginResult(
                token.value(),
                token.expiresInSeconds(),
                user.getEmail(),
                user.getDisplayName(),
                tenant.getId().toString(),
                tenant.getSlug(),
                membership.getRole().name()
        );
    }

    @Transactional
    public void changePassword(UUID userId, String currentPassword, String newPassword) {
        StaffUserEntity user = staffUserRepository.findById(userId)
                .orElseThrow(AuthenticationService::invalidCredentials);
        if (!user.isActive() || !passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw invalidCredentials();
        }
        if (newPassword.length() < 12 || newPassword.length() > 200) {
            throw RetailRuleException.badRequest(
                    "WEAK_PASSWORD", "New password must contain between 12 and 200 characters."
            );
        }
        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            throw RetailRuleException.badRequest("PASSWORD_UNCHANGED", "Choose a password different from the current password.");
        }
        user.changePasswordHash(passwordEncoder.encode(newPassword));
        staffUserRepository.save(user);
    }

    private static BadCredentialsException invalidCredentials() {
        return new BadCredentialsException("Email, password, or business details are incorrect.");
    }

    public record LoginResult(
            String accessToken,
            long expiresIn,
            String email,
            String displayName,
            String tenantId,
            String tenantSlug,
            String role
    ) {
    }
}
