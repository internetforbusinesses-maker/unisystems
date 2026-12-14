package com.unisystems.pos.security;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final AuthenticationService authenticationService;

    public AuthController(AuthenticationService authenticationService) {
        this.authenticationService = authenticationService;
    }

    @PostMapping("/login")
    public AuthenticationService.LoginResult login(@Valid @RequestBody LoginRequest request) {
        return authenticationService.authenticate(request.email(), request.password(), request.tenantSlug());
    }

    @GetMapping("/me")
    public SessionResponse currentSession(@AuthenticationPrincipal Jwt jwt) {
        return new SessionResponse(
                jwt.getSubject(),
                jwt.getClaimAsString("email"),
                jwt.getClaimAsString("display_name"),
                jwt.getClaimAsString("tenant_id"),
                jwt.getClaimAsString("tenant_slug"),
                jwt.getClaimAsString("role")
        );
    }

    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("isAuthenticated()")
    public void changePassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequest request
    ) {
        authenticationService.changePassword(
                UUID.fromString(jwt.getSubject()), request.currentPassword(), request.newPassword()
        );
    }

    public record LoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 200) String password,
            @NotBlank @Size(max = 80) String tenantSlug
    ) {
    }

    public record SessionResponse(
            String userId,
            String email,
            String displayName,
            String tenantId,
            String tenantSlug,
            String role
    ) {
    }

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 200) String currentPassword,
            @NotBlank @Size(min = 12, max = 200) String newPassword
    ) {}
}
