package com.fabrica.alguem_conhece_backend.notificacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.notificacao.dto.NotificacaoResponse;
import com.fabrica.alguem_conhece_backend.publicacao.Publicacao;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class NotificacaoService {
  private static final int MAX_TITLE_LENGTH = 90;

  private final NotificacaoRepository notificacaoRepository;
  private final UserRepository userRepository;

  public NotificacaoService(
      NotificacaoRepository notificacaoRepository,
      UserRepository userRepository
  ) {
    this.notificacaoRepository = notificacaoRepository;
    this.userRepository = userRepository;
  }

  @Transactional(readOnly = true)
  public List<NotificacaoResponse> listar(UserDetails userDetails) {
    User user = getUser(userDetails);
    return notificacaoRepository.findTop50ByDestinatario_IdOrderByCriadaEmDesc(user.getId()).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional
  public void marcarComoLida(Long notificacaoId, UserDetails userDetails) {
    User user = getUser(userDetails);
    Notificacao notificacao = notificacaoRepository
        .findByIdAndDestinatario_Id(notificacaoId, user.getId())
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificação não encontrada."));
    notificacao.setLida(true);
    notificacaoRepository.save(notificacao);
  }

  @Transactional
  public void marcarTodasComoLidas(UserDetails userDetails) {
    User user = getUser(userDetails);
    notificacaoRepository.marcarTodasComoLidas(user.getId());
  }

  /**
   * Avisa o autor da publicação e quem a acompanha de que há uma nova resposta.
   * Quem escreveu a resposta nunca é notificado, e ninguém recebe o aviso duas vezes.
   */
  @Transactional
  public void notificarNovoComentario(
      Publicacao publicacao,
      User autorDoComentario,
      Collection<User> destinatarios
  ) {
    String titulo = abreviar(publicacao.getTitulo());
    Set<Long> jaNotificados = new HashSet<>();
    List<Notificacao> novas = new ArrayList<>();
    for (User destinatario : destinatarios) {
      if (destinatario == null || destinatario.getId() == null) {
        continue;
      }
      if (destinatario.getId().equals(autorDoComentario.getId())) {
        continue;
      }
      if (!jaNotificados.add(destinatario.getId())) {
        continue;
      }
      boolean donoDaPergunta = publicacao.getAutor() != null
          && destinatario.getId().equals(publicacao.getAutor().getId());
      String mensagem = donoDaPergunta
          ? "Alguém respondeu à tua pergunta: «" + titulo + "»"
          : "Há uma nova resposta numa pergunta que acompanhas: «" + titulo + "»";
      novas.add(criar(destinatario, TipoNotificacao.NOVO_COMENTARIO, mensagem, publicacao));
    }
    if (!novas.isEmpty()) {
      notificacaoRepository.saveAll(novas);
    }
  }

  /** Avisa todos os administradores de que um utilizador já respondeu a 10, 20, 30... publicações. */
  @Transactional
  public void notificarAdminsMarco(User utilizador, long totalPublicacoes) {
    String mensagem = "O utilizador " + utilizador.getNumeroTelefone()
        + " já respondeu a " + totalPublicacoes + " publicações (elegível para recompensa).";
    List<Notificacao> novas = userRepository.findAllByRole(UserRole.ADMIN).stream()
        .map(admin -> criar(admin, TipoNotificacao.MARCO_COMENTARIOS, mensagem, null))
        .toList();
    if (!novas.isEmpty()) {
      notificacaoRepository.saveAll(novas);
    }
  }

  @Transactional
  public void notificarPublicacaoReprovada(User autor, String titulo) {
    String mensagem = "A tua publicação «" + abreviar(titulo) + "» foi reprovada e não será publicada.";
    notificacaoRepository.save(criar(autor, TipoNotificacao.PUBLICACAO_REPROVADA, mensagem, null));
  }

  @Transactional
  public void notificarContacto(User destinatario, TipoNotificacao tipo, String mensagem, Publicacao publicacao) {
    notificacaoRepository.save(criar(destinatario, tipo, mensagem, publicacao));
  }

  @Transactional
  public void removerDaPublicacao(Long publicacaoId) {
    notificacaoRepository.deleteAllByPublicacao_Id(publicacaoId);
  }

  private Notificacao criar(User destinatario, TipoNotificacao tipo, String mensagem, Publicacao publicacao) {
    Notificacao notificacao = new Notificacao();
    notificacao.setDestinatario(destinatario);
    notificacao.setTipo(tipo);
    notificacao.setMensagem(mensagem);
    notificacao.setPublicacao(publicacao);
    notificacao.setLida(false);
    return notificacao;
  }

  private NotificacaoResponse toResponse(Notificacao notificacao) {
    return new NotificacaoResponse(
        notificacao.getId(),
        notificacao.getTipo(),
        notificacao.getMensagem(),
        notificacao.getPublicacao() == null ? null : notificacao.getPublicacao().getId(),
        notificacao.isLida(),
        notificacao.getCriadaEm()
    );
  }

  private String abreviar(String texto) {
    if (texto == null) {
      return "";
    }
    String limpo = texto.trim();
    return limpo.length() <= MAX_TITLE_LENGTH ? limpo : limpo.substring(0, MAX_TITLE_LENGTH - 1) + "…";
  }

  private User getUser(UserDetails userDetails) {
    if (userDetails == null) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Inicia sessão para continuar.");
    }
    return userRepository.findByNumeroTelefone(userDetails.getUsername())
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "A sessão não está associada a um utilizador válido."
        ));
  }
}
