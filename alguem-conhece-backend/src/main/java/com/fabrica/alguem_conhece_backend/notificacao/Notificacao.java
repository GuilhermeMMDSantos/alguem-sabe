package com.fabrica.alguem_conhece_backend.notificacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.publicacao.Publicacao;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "notificacoes")
@Getter
@Setter
@NoArgsConstructor
public class Notificacao {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "destinatario_id", nullable = false)
  private User destinatario;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 40)
  private TipoNotificacao tipo;

  @Column(nullable = false, length = 400)
  private String mensagem;

  /** Publicação a que a notificação se refere (pode ser nula, ex.: avisos aos administradores). */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "publicacao_id")
  private Publicacao publicacao;

  @Column(nullable = false)
  private boolean lida;

  @Column(nullable = false, updatable = false)
  private LocalDateTime criadaEm;

  @PrePersist
  protected void aoCriar() {
    criadaEm = LocalDateTime.now();
  }
}
