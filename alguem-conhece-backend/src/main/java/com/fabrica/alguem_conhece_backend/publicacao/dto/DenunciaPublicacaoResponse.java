package com.fabrica.alguem_conhece_backend.publicacao.dto;

import java.time.LocalDateTime;

public record DenunciaPublicacaoResponse(
    Long id,
    Long publicacaoId,
    String tituloPublicacao,
    String detalhesPublicacao,
    String motivo,
    LocalDateTime criadaEm
) {}
