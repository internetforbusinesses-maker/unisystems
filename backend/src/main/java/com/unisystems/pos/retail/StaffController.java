package com.unisystems.pos.retail;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/staff")
@Validated
public class StaffController {
    private final StaffService staffService;

    public StaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<StaffService.StaffView> list(@RequestParam UUID branchId) {
        return staffService.list(branchId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public StaffService.StaffView create(@Valid @RequestBody CreateStaffRequest request) {
        return staffService.create(new StaffService.CreateStaffCommand(
                request.email(), request.displayName(), request.password(), request.role(), request.branchIds()
        ));
    }

    @PatchMapping("/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public StaffService.StaffView update(
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateStaffRequest request
    ) {
        return staffService.update(userId, new StaffService.UpdateStaffCommand(
                request.role(), request.active(), request.branchIds()
        ));
    }

    public record CreateStaffRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 120) String displayName,
            @NotBlank @Size(min = 12, max = 200) String password,
            @NotBlank @Pattern(regexp = "ADMIN|MANAGER|CASHIER") String role,
            @NotEmpty @Size(max = 100) List<UUID> branchIds
    ) {}

    public record UpdateStaffRequest(
            @NotBlank @Pattern(regexp = "ADMIN|MANAGER|CASHIER") String role,
            boolean active,
            List<UUID> branchIds
    ) {}
}
