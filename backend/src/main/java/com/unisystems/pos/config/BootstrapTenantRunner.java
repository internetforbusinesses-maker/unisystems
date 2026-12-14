package com.unisystems.pos.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class BootstrapTenantRunner implements ApplicationRunner {
    private final BootstrapTenantService bootstrapService;
    private final List<String> settings;

    public BootstrapTenantRunner(
            BootstrapTenantService bootstrapService,
            @Value("${unisystems.bootstrap.tenant-name:}") String tenantName,
            @Value("${unisystems.bootstrap.tenant-slug:}") String tenantSlug,
            @Value("${unisystems.bootstrap.branch-name:}") String branchName,
            @Value("${unisystems.bootstrap.branch-timezone:}") String branchTimezone,
            @Value("${unisystems.bootstrap.branch-currency:}") String branchCurrency,
            @Value("${unisystems.bootstrap.admin-name:}") String adminName,
            @Value("${unisystems.bootstrap.admin-email:}") String adminEmail,
            @Value("${unisystems.bootstrap.admin-password:}") String adminPassword
    ) {
        this.bootstrapService = bootstrapService;
        this.settings = List.of(
                tenantName,
                tenantSlug,
                branchName,
                branchTimezone,
                branchCurrency,
                adminName,
                adminEmail,
                adminPassword
        );
    }

    @Override
    public void run(ApplicationArguments args) {
        boolean anyConfigured = settings.stream().anyMatch(value -> !value.isBlank());
        if (!anyConfigured) {
            return;
        }
        if (settings.stream().anyMatch(String::isBlank)) {
            throw new IllegalStateException(
                    "Set the tenant, branch, and administrator bootstrap settings together."
            );
        }
        bootstrapService.createInitialTenant(
                settings.get(0),
                settings.get(1),
                settings.get(2),
                settings.get(3),
                settings.get(4),
                settings.get(5),
                settings.get(6),
                settings.get(7)
        );
    }
}
