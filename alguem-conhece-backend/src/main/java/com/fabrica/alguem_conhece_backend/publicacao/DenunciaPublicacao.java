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

@Entity
@Table(
    name = "denuncias_publicacao",
    uniqueConstraints = @UniqueConstraint(
        name = "uk_denuncia_publicacao_utilizador",
        columnNames = {"publicacao_id", "denunciante_id"}
    )
)
@Getter
@Setter
@NoArgsConstructor
public class DenunciaPublicacao {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 200)
  private String motivo;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "publicacao_id", nullable = false)
  private Publicacao publicacao;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "denunciante_id", nullable = false)
  private User denunciante;

  @Column(nullable = false, updatable = false)
  private LocalDateTime criadaEm;

  @PrePersist
  protected void aoCriar() {
    criadaEm = LocalDateTime.now();
  }
}
