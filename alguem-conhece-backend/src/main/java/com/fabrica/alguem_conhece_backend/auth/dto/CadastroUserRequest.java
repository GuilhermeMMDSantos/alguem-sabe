package com.fabrica.alguem_conhece_backend.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CadastroUserRequest(
    @NotBlank 
    @Pattern(
        regexp = "^9[0-9]{8}$",
        message = "O numero do telefone deve ter 9 algarismos"
    )
    String numeroTelefone,
    @NotBlank String senha,
    /** Opcional: sem ele, o servidor atribui um. */
    String nomeUtilizador
    ) {}