package com.fabrica.alguem_conhece_backend.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long>{
    boolean existsByNumeroTelefone(String numeroTelefone);
    Optional<User> findByNumeroTelefone(String numeroTelefone);
    boolean existsByNomeUtilizador(String nomeUtilizador);
    List<User> findAllByNomeUtilizadorIsNull();
    List<User> findAllByRole(UserRole role);
}