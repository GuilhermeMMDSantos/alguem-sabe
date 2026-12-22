package com.fabrica.alguem_conhece_backend.contacto;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.notificacao.NotificacaoService;
import com.fabrica.alguem_conhece_backend.notificacao.TipoNotificacao;
import com.fabrica.alguem_conhece_backend.publicacao.ComentarioRepository;
import com.fabrica.alguem_conhece_backend.publicacao.Publicacao;
import com.fabrica.alguem_conhece_backend.publicacao.PublicacaoRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/contact-requests")
public class PedidoContactoController {
  public record Pedido(Long publicacaoId, Long comentarioId) {}

  public record Resposta(Long id, boolean recebido, String utilizador, Long publicacaoId,
      String publicacao, String estado, String telefone) {}

  private final PedidoContactoRepository pedidos;
  private final PublicacaoRepository publicacoes;
  private final ComentarioRepository comentarios;
  private final UserRepository users;
  private final NotificacaoService notificacoes;

  public PedidoContactoController(PedidoContactoRepository pedidos, PublicacaoRepository publicacoes,
      ComentarioRepository comentarios, UserRepository users, NotificacaoService notificacoes) {
    this.pedidos = pedidos;
    this.publicacoes = publicacoes;
    this.comentarios = comentarios;
    this.users = users;
    this.notificacoes = notificacoes;
  }

  /** Pede o número ao autor do comentário ou, sem comentarioId, ao autor da publicação. */
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Transactional
  public void pedir(@RequestBody Pedido pedido, @AuthenticationPrincipal UserDetails details) {
    User eu = utilizador(details);
    Publicacao publicacao = publicacoes.findByIdForUpdate(pedido.publicacaoId())
        .filter(Publicacao::isAprovada)
        .orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Publicação não encontrada."));
    User outro = pedido.comentarioId() == null
        ? publicacao.getAutor()
        : comentarios.findByIdAndPublicacao_Id(pedido.comentarioId(), publicacao.getId())
            .filter(comentario -> comentario.isAprovado())
            .orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Resposta não encontrada."))
            .getAutor();
    if (outro == null || outro.getId().equals(eu.getId()) || outro.getRole() == UserRole.ADMIN) {
      throw erro(HttpStatus.FORBIDDEN, "Não é possível pedir este número.");
    }
    if (pedidos.existsBySolicitante_IdAndDestinatario_IdAndPublicacao_Id(eu.getId(), outro.getId(), publicacao.getId())) {
      throw erro(HttpStatus.CONFLICT, "Já pediste este número a partir desta publicação.");
    }
    PedidoContacto novo = new PedidoContacto();
    novo.solicitante = eu;
    novo.destinatario = outro;
    novo.publicacao = publicacao;
    pedidos.save(novo);
    notificacoes.notificarContacto(outro, TipoNotificacao.PEDIDO_CONTACTO,
        "@" + eu.getNomeUtilizador() + " pediu o teu número de telefone.", publicacao);
  }

  @GetMapping
  @Transactional(readOnly = true)
  public List<Resposta> listar(@AuthenticationPrincipal UserDetails details) {
    Long eu = utilizador(details).getId();
    return pedidos.findAllBySolicitante_IdOrDestinatario_IdOrderByCriadoEmDesc(eu, eu).stream()
        .map(pedido -> {
          boolean recebido = pedido.destinatario.getId().equals(eu);
          User outro = recebido ? pedido.solicitante : pedido.destinatario;
          // O número só é revelado a quem pediu, e apenas depois de aceite.
          String telefone = !recebido && pedido.estado == PedidoContacto.Estado.ACEITE
              ? outro.getNumeroTelefone() : null;
          return new Resposta(pedido.id, recebido, outro.getNomeUtilizador(), pedido.publicacao.getId(),
              pedido.publicacao.getTitulo(), pedido.estado.name(), telefone);
        })
        .toList();
  }

  @PutMapping("/{id}/accept")
  @Transactional
  public void aceitar(@PathVariable Long id, @AuthenticationPrincipal UserDetails details) {
    PedidoContacto pedido = pendente(id, details);
    pedido.estado = PedidoContacto.Estado.ACEITE;
    notificacoes.notificarContacto(pedido.solicitante, TipoNotificacao.CONTACTO_ACEITE,
        "@" + pedido.destinatario.getNomeUtilizador() + " partilhou o número contigo.", pedido.publicacao);
  }

  @PutMapping("/{id}/reject")
  @Transactional
  public void recusar(@PathVariable Long id, @AuthenticationPrincipal UserDetails details) {
    pendente(id, details).estado = PedidoContacto.Estado.RECUSADO;
  }

  private PedidoContacto pendente(Long id, UserDetails details) {
    Long eu = utilizador(details).getId();
    return pedidos.findById(id)
        .filter(pedido -> pedido.destinatario.getId().equals(eu) && pedido.estado == PedidoContacto.Estado.PENDENTE)
        .orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Pedido não encontrado."));
  }

  private User utilizador(UserDetails details) {
    return users.findByNumeroTelefone(details.getUsername())
        .orElseThrow(() -> erro(HttpStatus.UNAUTHORIZED, "Sessão inválida."));
  }

  private ResponseStatusException erro(HttpStatus status, String mensagem) {
    return new ResponseStatusException(status, mensagem);
  }
}
