package com.fabrica.alguem_conhece_backend.publicacao.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CriarComentarioRequest(
    @NotBlank(message = "Escreve a tua resposta.")
    @Size(max = 700, message = "A resposta deve ter no máximo 700 caracteres.")
    String texto
) {}
