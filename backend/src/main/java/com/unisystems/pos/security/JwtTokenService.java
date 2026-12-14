package com.unisystems.pos.security;

import com.unisystems.pos.tenant.TenantEntity;
import com.unisystems.pos.tenant.TenantRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
public class JwtTokenService {
    private final JwtEncoder jwtEncoder;
    private final String issuer;
    private final long lifetimeSeconds;

    public JwtTokenService(
            JwtEncoder jwtEncoder,
            @Value("${unisystems.jwt.issuer}") String issuer,
            @Value("${unisystems.jwt.lifetime-seconds}") long lifetimeSeconds
    ) {
        this.jwtEncoder = jwtEncoder;
        this.issuer = issuer;
        this.lifetimeSeconds = lifetimeSeconds;
    }

    public IssuedToken issue(StaffUserEntity user, TenantEntity tenant, TenantRole role) {
        Instant issuedAt = Instant.now();
        Instant expiresAt = issuedAt.plusSeconds(lifetimeSeconds);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .issuedAt(issuedAt)
                .expiresAt(expiresAt)
                .subject(user.getId().toString())
                .claim("email", user.getEmail())
                .claim("display_name", user.getDisplayName())
                .claim("tenant_id", tenant.getId().toString())
                .claim("tenant_slug", tenant.getSlug())
                .claim("role", role.name())
                .build();
        String value = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                claims
        )).getTokenValue();
        return new IssuedToken(value, lifetimeSeconds);
    }

    public record IssuedToken(String value, long expiresInSeconds) {
    }
}
