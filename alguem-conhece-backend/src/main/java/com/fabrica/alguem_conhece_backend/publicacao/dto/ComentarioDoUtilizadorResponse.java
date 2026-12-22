package com.fabrica.alguem_conhece_backend.publicacao.dto;

import java.time.LocalDateTime;

public record ComentarioDoUtilizadorResponse(
    Long id,
    String texto,
    boolean aprovado,
    LocalDateTime criadaEm,
    Long publicacaoId,
    String tituloPublicacao,
    String autor
) {}
