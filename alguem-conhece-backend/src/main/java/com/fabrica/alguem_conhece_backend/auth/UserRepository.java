package com.fabrica.alguem_conhece_backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long>{
    boolean existsByNumeroTelefone(String numeroTelefone);
}