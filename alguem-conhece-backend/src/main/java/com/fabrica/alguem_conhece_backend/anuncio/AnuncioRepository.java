package com.fabrica.alguem_conhece_backend.anuncio;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnuncioRepository extends JpaRepository<Anuncio, String> {
  @Transactional
  @Modifying
  @Query("update Anuncio a set a.visualizacoes = a.visualizacoes + 1 where a.posicao = :posicao")
  void contarVisualizacao(@Param("posicao") String posicao);

  @Transactional
  @Modifying
  @Query("update Anuncio a set a.cliques = a.cliques + 1 where a.posicao = :posicao")
  void contarClique(@Param("posicao") String posicao);
}
