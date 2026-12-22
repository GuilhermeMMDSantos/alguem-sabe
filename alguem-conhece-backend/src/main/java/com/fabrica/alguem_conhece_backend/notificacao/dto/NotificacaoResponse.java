package com.fabrica.alguem_conhece_backend.notificacao.dto;

import com.fabrica.alguem_conhece_backend.notificacao.TipoNotificacao;
import java.time.LocalDateTime;

public record NotificacaoResponse(
    Long id,
    TipoNotificacao tipo,
    String mensagem,
    Long publicacaoId,
    boolean lida,
    LocalDateTime criadaEm
) {}
