package com.fabrica.alguem_conhece_backend.publicacao;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PublicacaoRepository extends JpaRepository<Publicacao, Long> {
  List<Publicacao> findAllByAprovadaFalseOrderByCriadaEmAsc();

  List<Publicacao> findAllByOrderByCriadaEmDesc();

  List<Publicacao> findAllByAutor_IdOrderByCriadaEmDesc(Long autorId);

  @Query("select publicacao.id from Publicacao publicacao where publicacao.autor.id = :autorId")
  List<Long> findIdsByAutorId(@Param("autorId") Long autorId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select publicacao from Publicacao publicacao where publicacao.id = :id")
  Optional<Publicacao> findByIdForUpdate(@Param("id") Long id);
}
