package com.fabrica.alguem_conhece_backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record CadastroUserResponse(
     Long id,
     String numeroDoTelefone
){}