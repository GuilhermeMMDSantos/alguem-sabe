package com.fabrica.alguem_conhece_backend.contacto;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoContactoRepository extends JpaRepository<PedidoContacto, Long> {
  boolean existsBySolicitante_IdAndDestinatario_IdAndPublicacao_Id(Long solicitanteId, Long destinatarioId, Long publicacaoId);

  List<PedidoContacto> findAllBySolicitante_IdOrDestinatario_IdOrderByCriadoEmDesc(Long solicitanteId, Long destinatarioId);
}
