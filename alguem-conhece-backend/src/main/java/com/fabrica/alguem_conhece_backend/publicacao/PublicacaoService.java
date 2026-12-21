package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioDoUtilizadorResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarDenunciaPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.DenunciaPublicacaoResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.PublicacaoResponse;
import com.fabrica.alguem_conhece_backend.storage.SupabaseStorageService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PublicacaoService {
  private static final int MAX_COMMENTS_PER_POST = 5;

  private final PublicacaoRepository publicacaoRepository;
  private final ComentarioRepository comentarioRepository;
  private final DenunciaPublicacaoRepository denunciaRepository;
  private final UserRepository userRepository;
  private final SupabaseStorageService storageService;

  public PublicacaoService(
      PublicacaoRepository publicacaoRepository,
      ComentarioRepository comentarioRepository,
      DenunciaPublicacaoRepository denunciaRepository,
      UserRepository userRepository,
      SupabaseStorageService storageService
  ) {
    this.publicacaoRepository = publicacaoRepository;
    this.comentarioRepository = comentarioRepository;
    this.denunciaRepository = denunciaRepository;
    this.userRepository = userRepository;
    this.storageService = storageService;
  }

  @Transactional(readOnly = true)
  public List<PublicacaoResponse> listarPublicacoes() {
    return publicacaoRepository.findAllByOrderByCriadaEmDesc().stream()
        .map(this::toPublicacaoResponse)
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
            true,
            comment.getCriadaEm(),
            comment.getPublicacao().getId(),
            comment.getPublicacao().getTitulo()
        ))
        .toList();
  }

  @Transactional
  public PublicacaoResponse criarPublicacao(
      CriarPublicacaoRequest request,
      UserDetails userDetails
  ) {
    storageService.validatePublicPostImageUrls(request.imagens());
    Publicacao publicacao = new Publicacao();
    publicacao.setTitulo(request.titulo().trim());
    publicacao.setDetalhes(request.detalhes().trim());
    publicacao.setLocalizacao(request.localizacao() == null ? "" : request.localizacao().trim());
    publicacao.setImagens(List.copyOf(request.imagens()));
    publicacao.setAutor(getUser(userDetails));
    return toPublicacaoResponse(publicacaoRepository.save(publicacao));
  }

  @Transactional(readOnly = true)
  public List<ComentarioResponse> listarComentarios(Long publicacaoId, UserDetails userDetails) {
    ensurePublicationExists(publicacaoId);
    User viewer = userDetails == null ? null : getUser(userDetails);
    List<Comentario> comments = comentarioRepository.findAllByPublicacao_IdOrderByCriadaEmAsc(publicacaoId);
    return comments.stream().map(comment -> toComentarioResponse(comment, viewer)).toList();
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
    Publicacao publicacao = getPublication(publicacaoId);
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
    Publicacao publicacao = getPublication(publicacaoId);
    denunciaRepository.deleteAllByPublicacao_Id(publicacaoId);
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
    if (comentarioRepository.countByPublicacao_Id(publicacaoId) >= MAX_COMMENTS_PER_POST) {
      throw new ResponseStatusException(
          HttpStatus.CONFLICT,
          "Esta publicação já atingiu o limite de 5 respostas."
      );
    }

    User user = getUser(userDetails);
    Comentario comment = new Comentario();
    comment.setTexto(request.texto().trim());
    comment.setAprovado(true);
    comment.setPublicacao(publicacao);
    comment.setAutor(user);
    return toComentarioResponse(comentarioRepository.save(comment), user);
  }

  private PublicacaoResponse toPublicacaoResponse(Publicacao publicacao) {
    Long id = publicacao.getId();
    long commentCount = comentarioRepository.countByPublicacao_Id(id);
    return new PublicacaoResponse(
        id,
        publicacao.getTitulo(),
        publicacao.getDetalhes(),
        publicacao.getLocalizacao(),
        List.copyOf(publicacao.getImagens()),
        "Membro da comunidade",
        publicacao.getCriadaEm(),
        commentCount,
        commentCount
    );
  }

  private ComentarioResponse toComentarioResponse(Comentario comment, User viewer) {
    boolean authoredByViewer = viewer != null && comment.getAutor().getId().equals(viewer.getId());
    return new ComentarioResponse(
        comment.getId(),
        comment.getTexto(),
        "Membro da comunidade",
        true,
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

  private void ensurePublicationExists(Long publicacaoId) {
    if (!publicacaoRepository.existsById(publicacaoId)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Publicação não encontrada.");
    }
  }

  private Comentario getComment(Long publicacaoId, Long comentarioId) {
    return comentarioRepository.findByIdAndPublicacao_Id(comentarioId, publicacaoId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resposta não encontrada."));
  }
}
