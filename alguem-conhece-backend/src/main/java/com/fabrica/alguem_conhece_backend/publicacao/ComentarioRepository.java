package com.fabrica.alguem_conhece_backend.publicacao;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComentarioRepository extends JpaRepository<Comentario, Long> {
  Optional<Comentario> findByIdAndPublicacao_Id(Long id, Long publicacaoId);

  long countByPublicacao_Id(Long publicacaoId);

  boolean existsByPublicacao_IdAndAutor_Id(Long publicacaoId, Long autorId);

  /** Em quantas publicações diferentes o utilizador já respondeu. */
  @Query("select count(distinct c.publicacao.id) from Comentario c where c.autor.id = :autorId and c.aprovado = true")
  long contarPublicacoesComentadasPor(@Param("autorId") Long autorId);

  List<Comentario> findAllByPublicacao_IdOrderByCriadaEmAsc(Long publicacaoId);

  List<Comentario> findAllByAutor_IdOrderByCriadaEmDesc(Long autorId);

  long countByPublicacao_IdAndAprovadoTrue(Long publicacaoId);

  boolean existsByPublicacao_IdAndAutor_IdAndAprovadoTrue(Long publicacaoId, Long autorId);

  List<Comentario> findAllByAprovadoFalseOrderByCriadaEmAsc();

  void deleteAllByPublicacao_Id(Long publicacaoId);
}
