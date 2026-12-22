package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Um utilizador que acompanha uma publicação e quer ser avisado de novas respostas. */
@Entity
@Table(
    name = "seguimentos_publicacao",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_seguimento_publicacao_utilizador",
        columnNames = {"publicacao_id", "utilizador_id"}
    )
)
@Getter
@Setter
@NoArgsConstructor
public class SeguimentoPublicacao {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "publicacao_id", nullable = false)
  private Publicacao publicacao;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "utilizador_id", nullable = false)
  private User utilizador;

  @Column(nullable = false, updatable = false)
  private LocalDateTime criadaEm;

  @PrePersist
  protected void aoCriar() {
    criadaEm = LocalDateTime.now();
  }
}
