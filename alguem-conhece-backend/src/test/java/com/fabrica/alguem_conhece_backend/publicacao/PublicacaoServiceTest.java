package com.fabrica.alguem_conhece_backend.publicacao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.storage.SupabaseStorageService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class PublicacaoServiceTest {
  private static final String PHONE = "912345678";

  @Mock
  private PublicacaoRepository publicacaoRepository;

  @Mock
  private ComentarioRepository comentarioRepository;

  @Mock
  private UserRepository userRepository;

  @Mock
  private SupabaseStorageService storageService;

  @InjectMocks
  private PublicacaoService publicacaoService;

  private User member;
  private UserDetails userDetails;

  @BeforeEach
  void setUp() {
    member = new User();
    member.setId(7L);
    member.setNumeroTelefone(PHONE);
    member.setRole(UserRole.USER);
    userDetails = org.springframework.security.core.userdetails.User.withUsername(PHONE)
        .password("unused")
        .authorities("ROLE_USER")
        .build();
  }

  @Test
  void createsAndPersistsPublicationForAuthenticatedUser() {
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.save(any(Publicacao.class))).thenAnswer(invocation -> {
      Publicacao publication = invocation.getArgument(0);
      publication.setId(42L);
      return publication;
    });
    when(comentarioRepository.countByPublicacao_Id(42L)).thenReturn(0L);
    when(comentarioRepository.countByPublicacao_IdAndAprovadoTrue(42L)).thenReturn(0L);

    publicacaoService.criarPublicacao(
        new CriarPublicacaoRequest("  Procuro um técnico  ", "  Preciso de ajuda.  ", "Luanda", List.of()),
        userDetails
    );

    ArgumentCaptor<Publicacao> publicationCaptor = ArgumentCaptor.forClass(Publicacao.class);
    verify(publicacaoRepository).save(publicationCaptor.capture());
    Publicacao saved = publicationCaptor.getValue();
    assertEquals("Procuro um técnico", saved.getTitulo());
    assertEquals("Preciso de ajuda.", saved.getDetalhes());
    assertEquals(member, saved.getAutor());
    assertEquals(List.of(), saved.getImagens());
  }

  @Test
  void createsPendingCommentAndPersistsItForAuthenticatedUser() {
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    when(publicacaoRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(publication));
    when(comentarioRepository.countByPublicacao_Id(42L)).thenReturn(4L);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(comentarioRepository.save(any(Comentario.class))).thenAnswer(invocation -> {
      Comentario comment = invocation.getArgument(0);
      comment.setId(5L);
      return comment;
    });

    var response = publicacaoService.criarComentario(
        42L,
        new CriarComentarioRequest("  Conheço uma loja.  "),
        userDetails
    );

    ArgumentCaptor<Comentario> commentCaptor = ArgumentCaptor.forClass(Comentario.class);
    verify(comentarioRepository).save(commentCaptor.capture());
    assertEquals("Conheço uma loja.", commentCaptor.getValue().getTexto());
    assertFalse(commentCaptor.getValue().isAprovado());
    assertEquals(publication, commentCaptor.getValue().getPublicacao());
    assertEquals(member, commentCaptor.getValue().getAutor());
    assertFalse(response.aprovado());
  }

  @Test
  void rejectsCommentWhenPublicationAlreadyHasFiveComments() {
    when(publicacaoRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(new Publicacao()));
    when(comentarioRepository.countByPublicacao_Id(42L)).thenReturn(5L);

    ResponseStatusException error = assertThrows(
        ResponseStatusException.class,
        () -> publicacaoService.criarComentario(42L, new CriarComentarioRequest("Mais uma resposta"), userDetails)
    );

    assertEquals(409, error.getStatusCode().value());
    verify(comentarioRepository, never()).save(any(Comentario.class));
    verify(userRepository, never()).findByNumeroTelefone(PHONE);
  }
}
