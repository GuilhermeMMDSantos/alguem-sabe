package com.fabrica.alguem_conhece_backend.comprovativo;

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

/** A imagem fica na base de dados, e não no bucket público, porque é um documento privado. */
@Entity
@Table(name = "comprovativos", uniqueConstraints = @UniqueConstraint(columnNames = {"utilizador_id", "marco"}))
@Getter
@Setter
@NoArgsConstructor
public class Comprovativo {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "utilizador_id", nullable = false)
  private User utilizador;

  @Column(nullable = false)
  private int marco;

  @Column(nullable = false, columnDefinition = "text")
  private String imagem;

  @Column(nullable = false, updatable = false)
  private LocalDateTime criadaEm;

  @PrePersist
  protected void aoCriar() {
    criadaEm = LocalDateTime.now();
  }
}
