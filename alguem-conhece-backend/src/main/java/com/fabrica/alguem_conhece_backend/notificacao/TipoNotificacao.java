package com.fabrica.alguem_conhece_backend.notificacao;

public enum TipoNotificacao {
  /** Alguém respondeu a uma publicação que o utilizador criou ou acompanha. */
  NOVO_COMENTARIO,
  /** (Só administradores) Um utilizador atingiu um múltiplo de 10 publicações respondidas. */
  MARCO_COMENTARIOS,
  /** A publicação do utilizador foi reprovada pelo admin. */
  PUBLICACAO_REPROVADA,
  /** Alguém pediu o número de telefone do utilizador. */
  PEDIDO_CONTACTO,
  /** O pedido de número feito pelo utilizador foi aceite. */
  CONTACTO_ACEITE
}
