package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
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
  private final UserRepository userRepository;
  private final SupabaseStorageService storageService;

  public PublicacaoService(
      PublicacaoRepository publicacaoRepository,
      ComentarioRepository comentarioRepository,
      UserRepository userRepository,
      SupabaseStorageService storageService
  ) {
    this.publicacaoRepository = publicacaoRepository;
    this.comentarioRepository = comentarioRepository;
    this.userRepository = userRepository;
    this.storageService = storageService;
  }

  @Transactional(readOnly = true)
  public List<PublicacaoResponse> listarPublicacoes() {
    return publicacaoRepository.findAllByOrderByCriadaEmDesc().stream()
        .map(this::toPublicacaoResponse)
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
    User user = getUser(userDetails);
    List<Comentario> comments = user.getRole() == UserRole.ADMIN
        ? comentarioRepository.findAllByPublicacao_IdOrderByCriadaEmAsc(publicacaoId)
        : comentarioRepository.findVisibleToUser(publicacaoId, user.getNumeroTelefone());
    return comments.stream().map(comment -> toComentarioResponse(comment, user)).toList();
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
    comment.setAprovado(false);
    comment.setPublicacao(publicacao);
    comment.setAutor(user);
    return toComentarioResponse(comentarioRepository.save(comment), user);
  }

  @Transactional
  public ComentarioResponse aprovarComentario(
      Long publicacaoId,
      Long comentarioId,
      UserDetails userDetails
  ) {
    User moderator = requireAdmin(userDetails);
    Comentario comment = getComment(publicacaoId, comentarioId);
    comment.setAprovado(true);
    return toComentarioResponse(comentarioRepository.save(comment), moderator);
  }

  @Transactional
  public void removerComentario(Long publicacaoId, Long comentarioId, UserDetails userDetails) {
    requireAdmin(userDetails);
    comentarioRepository.delete(getComment(publicacaoId, comentarioId));
  }

  private PublicacaoResponse toPublicacaoResponse(Publicacao publicacao) {
    Long id = publicacao.getId();
    return new PublicacaoResponse(
        id,
        publicacao.getTitulo(),
        publicacao.getDetalhes(),
        publicacao.getLocalizacao(),
        List.copyOf(publicacao.getImagens()),
        "Membro da comunidade",
        publicacao.getCriadaEm(),
        comentarioRepository.countByPublicacao_Id(id),
        comentarioRepository.countByPublicacao_IdAndAprovadoTrue(id)
    );
  }

  private ComentarioResponse toComentarioResponse(Comentario comment, User viewer) {
    return new ComentarioResponse(
        comment.getId(),
        comment.getTexto(),
        "Membro da comunidade",
        comment.isAprovado(),
        comment.getAutor().getId().equals(viewer.getId()),
        comment.getCriadaEm()
    );
  }

  private User getUser(UserDetails userDetails) {
    return userRepository.findByNumeroTelefone(userDetails.getUsername())
        .orElseThrow(() -> new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "A sessão não está associada a um utilizador válido."
        ));
  }

  private User requireAdmin(UserDetails userDetails) {
    User user = getUser(userDetails);
    if (user.getRole() != UserRole.ADMIN) {
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Apenas moderadores podem rever respostas.");
    }
    return user;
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
