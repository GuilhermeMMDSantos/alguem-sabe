package com.fabrica.alguem_conhece_backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank String numeroTelefone,
        @NotBlank String senha
) {}