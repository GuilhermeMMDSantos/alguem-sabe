package com.fabrica.alguem_conhece_backend.publicacao.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CriarDenunciaPublicacaoRequest(
    @NotBlank(message = "Indica o motivo da denúncia.")
    @Size(max = 200, message = "O motivo da denúncia deve ter no máximo 200 caracteres.")
    String motivo
) {}
