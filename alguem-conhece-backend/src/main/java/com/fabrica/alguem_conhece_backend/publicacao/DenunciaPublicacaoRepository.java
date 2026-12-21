package com.fabrica.alguem_conhece_backend.publicacao;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DenunciaPublicacaoRepository extends JpaRepository<DenunciaPublicacao, Long> {
  boolean existsByPublicacao_IdAndDenunciante_Id(Long publicacaoId, Long denuncianteId);

  List<DenunciaPublicacao> findAllByOrderByCriadaEmDesc();

  void deleteAllByPublicacao_Id(Long publicacaoId);
}
