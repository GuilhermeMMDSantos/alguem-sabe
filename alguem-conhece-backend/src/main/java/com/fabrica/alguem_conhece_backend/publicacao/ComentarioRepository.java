package com.fabrica.alguem_conhece_backend.publicacao;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComentarioRepository extends JpaRepository<Comentario, Long> {
  Optional<Comentario> findByIdAndPublicacao_Id(Long id, Long publicacaoId);

  long countByPublicacao_Id(Long publicacaoId);

  long countByPublicacao_IdAndAprovadoTrue(Long publicacaoId);

  List<Comentario> findAllByPublicacao_IdOrderByCriadaEmAsc(Long publicacaoId);

  List<Comentario> findAllByPublicacao_IdAndAprovadoTrueOrderByCriadaEmAsc(Long publicacaoId);

  @Query("""
      select comentario from Comentario comentario
      where comentario.publicacao.id = :publicacaoId
      and (comentario.aprovado = true or comentario.autor.numeroTelefone = :numeroTelefone)
      order by comentario.criadaEm asc
      """)
  List<Comentario> findVisibleToUser(
      @Param("publicacaoId") Long publicacaoId,
      @Param("numeroTelefone") String numeroTelefone
  );
}
