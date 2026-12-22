package com.fabrica.alguem_conhece_backend.comprovativo;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComprovativoRepository extends JpaRepository<Comprovativo, Long> {
  List<Comprovativo> findAllByUtilizador_IdOrderByMarcoDesc(Long utilizadorId);

  long countByUtilizador_Id(Long utilizadorId);
}
