package com.fabrica.alguem_conhece_backend.notificacao;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificacaoRepository extends JpaRepository<Notificacao, Long> {
  List<Notificacao> findTop50ByDestinatario_IdOrderByCriadaEmDesc(Long destinatarioId);

  Optional<Notificacao> findByIdAndDestinatario_Id(Long id, Long destinatarioId);

  @Modifying
  @Query("update Notificacao n set n.lida = true where n.destinatario.id = :destinatarioId and n.lida = false")
  int marcarTodasComoLidas(@Param("destinatarioId") Long destinatarioId);

  void deleteAllByPublicacao_Id(Long publicacaoId);
}
