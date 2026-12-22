package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import org.hibernate.annotations.ColumnDefault;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "publicacoes")
@Getter
@Setter
@NoArgsConstructor
public class Publicacao {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 120)
  private String titulo;

  @Column(nullable = false, length = 700)
  private String detalhes;

  @Column(length = 60)
  private String localizacao;

  @ElementCollection
  @CollectionTable(name = "publicacao_imagens", joinColumns = @JoinColumn(name = "publicacao_id"))
  @OrderColumn(name = "ordem")
  @Column(name = "url_imagem", nullable = false, length = 512)
  private List<String> imagens = new ArrayList<>();

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "autor_id", nullable = false)
  private User autor;

  /** As que já existiam ficam aprovadas; as novas esperam pelo admin. */
  @ColumnDefault("true")
  @Column(nullable = false)
  private boolean aprovada;

  @Column(nullable = false, updatable = false)
  private LocalDateTime criadaEm;

  @PrePersist
  protected void aoCriar() {
    criadaEm = LocalDateTime.now();
  }
}
