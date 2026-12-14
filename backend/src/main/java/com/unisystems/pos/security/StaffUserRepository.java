package com.unisystems.pos.security;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface StaffUserRepository extends JpaRepository<StaffUserEntity, UUID> {
    Optional<StaffUserEntity> findByEmailIgnoreCase(String email);
}
