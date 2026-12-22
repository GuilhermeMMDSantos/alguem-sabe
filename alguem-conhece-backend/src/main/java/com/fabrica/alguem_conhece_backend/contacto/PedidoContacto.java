package com.fabrica.alguem_conhece_backend.contacto;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.publicacao.Publicacao;
import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.time.LocalDateTime;

@Entity
@Table(name = "pedidos_contacto", uniqueConstraints =
    @UniqueConstraint(columnNames = {"solicitante_id", "destinatario_id", "publicacao_id"}))
public class PedidoContacto {
  public enum Estado { PENDENTE, ACEITE, RECUSADO }

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "solicitante_id", nullable = false)
  User solicitante;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "destinatario_id", nullable = false)
  User destinatario;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "publicacao_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  Publicacao publicacao;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  Estado estado = Estado.PENDENTE;

  @Column(nullable = false, updatable = false)
  LocalDateTime criadoEm = LocalDateTime.now();
}
