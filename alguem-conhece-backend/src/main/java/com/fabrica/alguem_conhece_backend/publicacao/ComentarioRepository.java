package com.fabrica.alguem_conhece_backend.publicacao;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComentarioRepository extends JpaRepository<Comentario, Long> {
  Optional<Comentario> findByIdAndPublicacao_Id(Long id, Long publicacaoId);

  long countByPublicacao_Id(Long publicacaoId);

  List<Comentario> findAllByPublicacao_IdOrderByCriadaEmAsc(Long publicacaoId);

  List<Comentario> findAllByAutor_IdOrderByCriadaEmDesc(Long autorId);

  void deleteAllByPublicacao_Id(Long publicacaoId);
}
