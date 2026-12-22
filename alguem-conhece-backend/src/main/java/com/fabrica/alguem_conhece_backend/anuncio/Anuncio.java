package com.fabrica.alguem_conhece_backend.anuncio;

import org.hibernate.annotations.ColumnDefault;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "anuncios")
@Getter
@NoArgsConstructor
public class Anuncio {
  @Id
  @Column(length = 10)
  private String posicao;

  @Column(name = "url_imagem", nullable = false, length = 512)
  private String imagem;

  @Column(length = 512)
  private String ligacao;

  @ColumnDefault("0")
  @Column(nullable = false)
  private long visualizacoes;

  @ColumnDefault("0")
  @Column(nullable = false)
  private long cliques;

  /** Uma imagem nova é uma campanha nova: os contadores começam em zero. */
  public Anuncio(String posicao, String imagem) {
    this.posicao = posicao;
    this.imagem = imagem;
  }

  public void setLigacao(String ligacao) {
    this.ligacao = ligacao;
  }
}
