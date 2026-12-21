package com.fabrica.alguem_conhece_backend.publicacao.dto;

import java.time.LocalDateTime;

public record ComentarioResponse(
    Long id,
    String texto,
    String autor,
    boolean aprovado,
    boolean doUtilizador,
    LocalDateTime criadaEm
) {}
