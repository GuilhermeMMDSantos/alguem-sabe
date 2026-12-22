package com.fabrica.alguem_conhece_backend.publicacao.dto;

import java.time.LocalDateTime;
import java.util.List;

public record PublicacaoResponse(
    Long id,
    String titulo,
    String detalhes,
    String localizacao,
    List<String> imagens,
    String autor,
    LocalDateTime criadaEm,
    long totalComentarios,
    long comentariosAprovados,
    boolean aprovada
) {}
