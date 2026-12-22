package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.notificacao.NotificacaoService;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioDoUtilizadorResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarDenunciaPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.DenunciaPublicacaoResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.PublicacaoResponse;
import com.fabrica.alguem_conhece_backend.storage.SupabaseStorageService;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PublicacaoService {
  private static final int MAX_COMMENTS_PER_POST = 5;
  /** De 10 em 10 publicações respondidas, os administradores são avisados. */
  static final int PUBLICACOES_POR_MARCO = 10;

  private final PublicacaoRepository publicacaoRepository;
  private final ComentarioRepository comentarioRepository;
  private final DenunciaPublicacaoRepository denunciaRepository;
  private final UserRepository userRepository;
  private final SupabaseStorageService storageService;
  private final SeguimentoPublicacaoRepository seguimentoRepository;
  private final NotificacaoService notificacaoService;

  public PublicacaoService(
      PublicacaoRepository publicacaoRepository,
      ComentarioRepository comentarioRepository,
      DenunciaPublicacaoRepository denunciaRepository,
      UserRepository userRepository,
      SupabaseStorageService storageService,
      SeguimentoPublicacaoRepository seguimentoRepository,
      NotificacaoService notificacaoService
  ) {
    this.publicacaoRepository = publicacaoRepository;
    this.comentarioRepository = comentarioRepository;
    this.denunciaRepository = denunciaRepository;
    this.userRepository = userRepository;
    this.storageService = storageService;
    this.seguimentoRepository = seguimentoRepository;
    this.notificacaoService = notificacaoService;
  }

  @Transactional(readOnly = true)
  public List<PublicacaoResponse> listarPublicacoes(UserDetails userDetails) {
    User viewer = userDetails == null ? null : getUser(userDetails);
    return publicacaoRepository.findAllByOrderByCriadaEmDesc().stream()
        .filter(publicacao -> podeVer(publicacao, viewer))
        .map(publicacao -> toPublicacaoResponse(publicacao, eAdmin(viewer)))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<PublicacaoResponse> listarMinhasPublicacoes(UserDetails userDetails) {
    User user = getUser(userDetails);
    return publicacaoRepository.findAllByAutor_IdOrderByCriadaEmDesc(user.getId()).stream()
        .map(this::toPublicacaoResponse)
        .toList();
  }

  @Transactional(readOnly = true)
  public List<ComentarioDoUtilizadorResponse> listarMeusComentarios(UserDetails userDetails) {
    User user = getUser(userDetails);
    return comentarioRepository.findAllByAutor_IdOrderByCriadaEmDesc(user.getId()).stream()
        .map(comment -> new ComentarioDoUtilizadorResponse(
            comment.getId(),
            comment.getTexto(),
            comment.isAprovado(),
            comment.getCriadaEm(),
            comment.getPublicacao().getId(),
            comment.getPublicacao().getTitulo(),
            identificador(comment.getAutor(), false)
        ))
        .toList();
  }

  @Transactional
  public PublicacaoResponse criarPublicacao(
      CriarPublicacaoRequest request,
      UserDetails userDetails
  ) {
    requireMember(getUser(userDetails));
    storageService.validatePublicPostImageUrls(request.imagens());
    Publicacao publicacao = new Publicacao();
    publicacao.setTitulo(tituloDe(request));
    publicacao.setDetalhes(request.detalhes().trim());
    publicacao.setLocalizacao(request.localizacao() == null ? "" : request.localizacao().trim());
    publicacao.setImagens(List.copyOf(request.imagens()));
    publicacao.setAutor(getUser(userDetails));
    return toPublicacaoResponse(publicacaoRepository.save(publicacao));
  }

  /** O formulário só tem a descrição; o título (usado nos avisos) é o início dela. */
  private String tituloDe(CriarPublicacaoRequest request) {
    if (request.titulo() != null && !request.titulo().isBlank()) {
      return request.titulo().trim();
    }
    String texto = request.detalhes().replaceAll("\\s+", " ").trim();
    return texto.length() <= 120 ? texto : texto.substring(0, 119).trim() + "…";
  }

  @Transactional(readOnly = true)
  public List<ComentarioResponse> listarComentarios(Long publicacaoId, UserDetails userDetails) {
    User viewer = userDetails == null ? null : getUser(userDetails);
    getVisiblePublication(publicacaoId, viewer);
    List<Comentario> comments = comentarioRepository.findAllByPublicacao_IdOrderByCriadaEmAsc(publicacaoId);
    // Por aprovar, uma resposta só é visível para quem a escreveu e para o admin.
    return comments.stream()
        .filter(comment -> comment.isAprovado() || (viewer != null
            && (viewer.getRole() == UserRole.ADMIN || comment.getAutor().getId().equals(viewer.getId()))))
        .map(comment -> toComentarioResponse(comment, viewer))
        .toList();
  }

  @Transactional(readOnly = true)
  public List<DenunciaPublicacaoResponse> listarDenuncias(UserDetails userDetails) {
    requireAdmin(userDetails);
    return denunciaRepository.findAllByOrderByCriadaEmDesc().stream()
        .map(this::toDenunciaResponse)
        .toList();
  }

  @Transactional
  public DenunciaPublicacaoResponse denunciarPublicacao(
      Long publicacaoId,
      CriarDenunciaPublicacaoRequest request,
      UserDetails userDetails
  ) {
    User reporter = getUser(userDetails);
    Publicacao publicacao = getVisiblePublication(publicacaoId, reporter);
    if (publicacao.getAutor().getId().equals(reporter.getId())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Não podes denunciar a tua própria publicação.");
    }
    if (denunciaRepository.existsByPublicacao_IdAndDenunciante_Id(publicacaoId, reporter.getId())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Já denunciaste esta publicação.");
    }

    DenunciaPublicacao denuncia = new DenunciaPublicacao();
    denuncia.setPublicacao(publicacao);
    denuncia.setDenunciante(reporter);
    denuncia.setMotivo(request.motivo().trim());
    return toDenunciaResponse(denunciaRepository.save(denuncia));
  }

  @Transactional
  public void removerPublicacao(Long publicacaoId, UserDetails userDetails) {
    requireAdmin(userDetails);
    apagar(getPublication(publicacaoId));
  }

  @Transactional(readOnly = true)
  public List<PublicacaoResponse> listarPublicacoesPendentes(UserDetails userDetails) {
    requireAdmin(userDetails);
    return publicacaoRepository.findAllByAprovadaFalseOrderByCriadaEmAsc().stream()
        .map(publicacao -> toPublicacaoResponse(publicacao, true))
        .toList();
  }

  @Transactional
  public void aprovarPublicacao(Long publicacaoId, UserDetails userDetails) {
    requireAdmin(userDetails);
    getPublication(publicacaoId).setAprovada(true);
  }

  /** Reprovar apaga a publicação e avisa quem a escreveu. */
  @Transactional
  public void reprovarPublicacao(Long publicacaoId, UserDetails userDetails) {
    requireAdmin(userDetails);
    Publicacao publicacao = getPublication(publicacaoId);
    if (publicacao.isAprovada()) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta publicação já foi aprovada.");
    }
    User autor = publicacao.getAutor();
    String titulo = publicacao.getTitulo();
    apagar(publicacao);
    notificacaoService.notificarPublicacaoReprovada(autor, titulo);
  }

  private void apagar(Publicacao publicacao) {
    Long publicacaoId = publicacao.getId();
    denunciaRepository.deleteAllByPublicacao_Id(publicacaoId);
    seguimentoRepository.deleteAllByPublicacao_Id(publicacaoId);
    notificacaoService.removerDaPublicacao(publicacaoId);
    comentarioRepository.deleteAllByPublicacao_Id(publicacaoId);
    publicacaoRepository.delete(publicacao);
  }

  @Transactional
  public void removerComentario(Long publicacaoId, Long comentarioId, UserDetails userDetails) {
    requireAdmin(userDetails);
    comentarioRepository.delete(getComment(publicacaoId, comentarioId));
  }

  @Transactional
  public ComentarioResponse criarComentario(
      Long publicacaoId,
      CriarComentarioRequest request,
      UserDetails userDetails
  ) {
    Publicacao publicacao = publicacaoRepository.findByIdForUpdate(publicacaoId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Publicação não encontrada."));
    if (!publicacao.isAprovada()) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Esta publicação ainda não foi aprovada.");
    }
    if (comentarioRepository.countByPublicacao_Id(publicacaoId) >= MAX_COMMENTS_PER_POST) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Esta publicação já atingiu o limite de 5 respostas."
      );
    }

    User user = getUser(userDetails);
    requireMember(user);
    if (publicacao.getAutor() != null && publicacao.getAutor().getId().equals(user.getId())) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Não podes responder à tua própria publicação.");
    }
    if (comentarioRepository.existsByPublicacao_IdAndAutor_Id(publicacaoId, user.getId())) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Só podes responder uma vez a cada publicação.");
    }
    Comentario comment = new Comentario();
    comment.setTexto(request.texto().trim());
    comment.setAprovado(false);
    comment.setPublicacao(publicacao);
    comment.setAutor(user);
    Comentario saved = comentarioRepository.save(comment);

    seguir(publicacao, user);
    return toComentarioResponse(saved, user);
  }

  @Transactional(readOnly = true)
  public List<ComentarioDoUtilizadorResponse> listarPendentes(UserDetails userDetails) {
    requireAdmin(userDetails);
    return comentarioRepository.findAllByAprovadoFalseOrderByCriadaEmAsc().stream()
        .map(comment -> new ComentarioDoUtilizadorResponse(
            comment.getId(),
            comment.getTexto(),
            false,
            comment.getCriadaEm(),
            comment.getPublicacao().getId(),
            comment.getPublicacao().getTitulo(),
            identificador(comment.getAutor(), true)
        ))
        .toList();
  }

  /** Só na aprovação é que a resposta conta, avisa os interessados e pode dar recompensa. */
  @Transactional
  public void aprovarComentario(Long publicacaoId, Long comentarioId, UserDetails userDetails) {
    requireAdmin(userDetails);
    Comentario comment = getComment(publicacaoId, comentarioId);
    if (comment.isAprovado()) {
      return;
    }
    User autor = comment.getAutor();
    boolean primeiraAprovada = !comentarioRepository
        .existsByPublicacao_IdAndAutor_IdAndAprovadoTrue(publicacaoId, autor.getId());
    comment.setAprovado(true);
    comentarioRepository.saveAndFlush(comment);
    notificarInteressados(comment.getPublicacao(), autor);
    avisarAdminsSeAtingiuMarco(autor, primeiraAprovada);
  }

  /** Ids das publicações que o utilizador acompanha, incluindo as que ele próprio criou. */
  @Transactional(readOnly = true)
  public List<Long> listarPublicacoesAcompanhadas(UserDetails userDetails) {
    User user = getUser(userDetails);
    Set<Long> ids = new LinkedHashSet<>(seguimentoRepository.findPublicacaoIdsByUtilizadorId(user.getId()));
    ids.addAll(publicacaoRepository.findIdsByAutorId(user.getId()));
    return List.copyOf(ids);
  }

  @Transactional
  public void acompanharPublicacao(Long publicacaoId, UserDetails userDetails) {
    User user = getUser(userDetails);
    seguir(getVisiblePublication(publicacaoId, user), user);
  }

  @Transactional
  public void deixarDeAcompanharPublicacao(Long publicacaoId, UserDetails userDetails) {
    User user = getUser(userDetails);
    Publicacao publicacao = getPublication(publicacaoId);
    if (publicacao.getAutor() != null && publicacao.getAutor().getId().equals(user.getId())) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Recebes sempre notificações sobre as tuas próprias publicações."
      );
    }
    seguimentoRepository.deleteByPublicacao_IdAndUtilizador_Id(publicacaoId, user.getId());
  }

  private void seguir(Publicacao publicacao, User user) {
    if (seguimentoRepository.existsByPublicacao_IdAndUtilizador_Id(publicacao.getId(), user.getId())) {
      return;
    }
    SeguimentoPublicacao seguimento = new SeguimentoPublicacao();
    seguimento.setPublicacao(publicacao);
    seguimento.setUtilizador(user);
    seguimentoRepository.save(seguimento);
  }

  private void notificarInteressados(Publicacao publicacao, User autorDoComentario) {
    Map<Long, User> destinatarios = new LinkedHashMap<>();
    if (publicacao.getAutor() != null) {
      destinatarios.put(publicacao.getAutor().getId(), publicacao.getAutor());
    }
    for (SeguimentoPublicacao seguimento : seguimentoRepository.findAllByPublicacao_Id(publicacao.getId())) {
      destinatarios.putIfAbsent(seguimento.getUtilizador().getId(), seguimento.getUtilizador());
    }
    notificacaoService.notificarNovoComentario(publicacao, autorDoComentario, destinatarios.values());
  }

  /**
   * Conta publicações diferentes: voltar a responder na mesma publicação não conta
   * e por isso não volta a avisar. Só utilizadores comuns contam para a recompensa.
   */
  private void avisarAdminsSeAtingiuMarco(User user, boolean primeiraRespostaNestaPublicacao) {
    if (!primeiraRespostaNestaPublicacao || user.getRole() != UserRole.USER) {
      return;
    }
    long total = comentarioRepository.contarPublicacoesComentadasPor(user.getId());
    if (total > 0 && total % PUBLICACOES_POR_MARCO == 0) {
      notificacaoService.notificarAdminsMarco(user, total);
    }
  }

  private PublicacaoResponse toPublicacaoResponse(Publicacao publicacao) {
    return toPublicacaoResponse(publicacao, false);
  }

  private PublicacaoResponse toPublicacaoResponse(Publicacao publicacao, boolean paraAdmin) {
    Long id = publicacao.getId();
    long commentCount = comentarioRepository.countByPublicacao_Id(id);
    return new PublicacaoResponse(
        id,
        publicacao.getTitulo(),
        publicacao.getDetalhes(),
        publicacao.getLocalizacao(),
        List.copyOf(publicacao.getImagens()),
        identificador(publicacao.getAutor(), paraAdmin),
        publicacao.getCriadaEm(),
        commentCount,
        comentarioRepository.countByPublicacao_IdAndAprovadoTrue(id),
        publicacao.isAprovada()
    );
  }

  private ComentarioResponse toComentarioResponse(Comentario comment, User viewer) {
    boolean authoredByViewer = viewer != null && comment.getAutor().getId().equals(viewer.getId());
    return new ComentarioResponse(
        comment.getId(),
        comment.getTexto(),
        identificador(comment.getAutor(), eAdmin(viewer)),
        comment.isAprovado(),
        authoredByViewer,
        comment.getCriadaEm()
    );
  }

  private DenunciaPublicacaoResponse toDenunciaResponse(DenunciaPublicacao denuncia) {
    Publicacao publicacao = denuncia.getPublicacao();
    return new DenunciaPublicacaoResponse(
        denuncia.getId(),
        publicacao.getId(),
        publicacao.getTitulo(),
        publicacao.getDetalhes(),
        denuncia.getMotivo(),
        denuncia.getCriadaEm()
    );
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

  private void requireMember(User user) {
    if (user.getRole() == UserRole.ADMIN) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "O administrador não publica nem comenta.");
    }
  }

  private User requireAdmin(UserDetails userDetails) {
    User user = getUser(userDetails);
    if (user.getRole() != UserRole.ADMIN) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas administradores podem moderar conteúdo.");
    }
    return user;
  }

  private Publicacao getPublication(Long publicacaoId) {
    return publicacaoRepository.findById(publicacaoId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Publicação não encontrada."));
  }

  /** O público vê só o nome de utilizador; o admin vê também o número, para moderar e pagar. */
  private String identificador(User user, boolean paraAdmin) {
    if (user == null || user.getNomeUtilizador() == null) {
      return "Membro da comunidade";
    }
    return paraAdmin ? user.getNomeUtilizador() + " (" + user.getNumeroTelefone() + ")" : user.getNomeUtilizador();
  }

  private boolean eAdmin(User user) {
    return user != null && user.getRole() == UserRole.ADMIN;
  }

  private boolean podeVer(Publicacao publicacao, User viewer) {
    return publicacao.isAprovada() || (viewer != null && (viewer.getRole() == UserRole.ADMIN
        || (publicacao.getAutor() != null && publicacao.getAutor().getId().equals(viewer.getId()))));
  }

  /** Para quem não a pode ver, uma publicação pendente não existe. */
  private Publicacao getVisiblePublication(Long publicacaoId, User viewer) {
    Publicacao publicacao = getPublication(publicacaoId);
    if (!podeVer(publicacao, viewer)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Publicação não encontrada.");
    }
    return publicacao;
  }

  private Comentario getComment(Long publicacaoId, Long comentarioId) {
    return comentarioRepository.findByIdAndPublicacao_Id(comentarioId, publicacaoId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resposta não encontrada."));
  }
}
