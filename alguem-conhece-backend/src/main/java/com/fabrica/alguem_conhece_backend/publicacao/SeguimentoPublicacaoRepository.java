package com.fabrica.alguem_conhece_backend.publicacao;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SeguimentoPublicacaoRepository extends JpaRepository<SeguimentoPublicacao, Long> {
  boolean existsByPublicacao_IdAndUtilizador_Id(Long publicacaoId, Long utilizadorId);

  List<SeguimentoPublicacao> findAllByPublicacao_Id(Long publicacaoId);

  @Query("select s.publicacao.id from SeguimentoPublicacao s where s.utilizador.id = :utilizadorId")
  List<Long> findPublicacaoIdsByUtilizadorId(@Param("utilizadorId") Long utilizadorId);

  void deleteByPublicacao_IdAndUtilizador_Id(Long publicacaoId, Long utilizadorId);

  void deleteAllByPublicacao_Id(Long publicacaoId);
}
