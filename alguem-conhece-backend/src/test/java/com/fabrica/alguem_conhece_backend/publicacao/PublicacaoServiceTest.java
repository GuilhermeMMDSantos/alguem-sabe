package com.fabrica.alguem_conhece_backend.publicacao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarDenunciaPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.storage.SupabaseStorageService;
import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;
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
  private DenunciaPublicacaoRepository denunciaRepository;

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
  void listsOnlyTheAuthenticatedUsersPublications() {
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setTitulo("A minha publicação");
    publication.setDetalhes("Detalhes");
    publication.setImagens(List.of());
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.findAllByAutor_IdOrderByCriadaEmDesc(member.getId()))
        .thenReturn(List.of(publication));
    when(comentarioRepository.countByPublicacao_Id(42L)).thenReturn(1L);

    var response = publicacaoService.listarMinhasPublicacoes(userDetails);

    assertEquals(1, response.size());
    assertEquals(42L, response.getFirst().id());
    assertEquals("A minha publicação", response.getFirst().titulo());
    verify(publicacaoRepository).findAllByAutor_IdOrderByCriadaEmDesc(member.getId());
  }

  @Test
  void listsTheAuthenticatedUsersCommentsWithTheirPublicationTitle() {
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setTitulo("Publicação original");
    Comentario comment = new Comentario();
    comment.setId(23L);
    comment.setTexto("A minha resposta");
    comment.setAprovado(false);
    comment.setCriadaEm(LocalDateTime.of(2026, 12, 21, 12, 0));
    comment.setPublicacao(publication);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(comentarioRepository.findAllByAutor_IdOrderByCriadaEmDesc(member.getId()))
        .thenReturn(List.of(comment));

    var response = publicacaoService.listarMeusComentarios(userDetails);

    assertEquals(1, response.size());
    assertEquals("A minha resposta", response.getFirst().texto());
    assertEquals("Publicação original", response.getFirst().tituloPublicacao());
    assertTrue(response.getFirst().aprovado());
    verify(comentarioRepository).findAllByAutor_IdOrderByCriadaEmDesc(member.getId());
  }

  @Test
  void listsAllCommentsForAnonymousVisitors() {
    Comentario comment = new Comentario();
    comment.setId(23L);
    comment.setTexto("Resposta pública");
    comment.setAutor(member);
    comment.setAprovado(false);
    comment.setCriadaEm(LocalDateTime.of(2026, 12, 21, 12, 0));
    when(publicacaoRepository.existsById(42L)).thenReturn(true);
    when(comentarioRepository.findAllByPublicacao_IdOrderByCriadaEmAsc(42L)).thenReturn(List.of(comment));

    var response = publicacaoService.listarComentarios(42L, null);

    assertEquals(1, response.size());
    assertEquals("Resposta pública", response.getFirst().texto());
    assertTrue(response.getFirst().aprovado());
    assertFalse(response.getFirst().doUtilizador());
    verify(userRepository, never()).findByNumeroTelefone(PHONE);
  }

  @Test
  void createsAndPublishesCommentImmediatelyForAuthenticatedUser() {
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
    assertTrue(commentCaptor.getValue().isAprovado());
    assertEquals(publication, commentCaptor.getValue().getPublicacao());
    assertEquals(member, commentCaptor.getValue().getAutor());
    assertTrue(response.aprovado());
  }

  @Test
  void createsOneReportForAnAuthenticatedMember() {
    User author = new User();
    author.setId(8L);
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setAutor(author);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.findById(42L)).thenReturn(Optional.of(publication));
    when(denunciaRepository.existsByPublicacao_IdAndDenunciante_Id(42L, member.getId())).thenReturn(false);
    when(denunciaRepository.save(any(DenunciaPublicacao.class))).thenAnswer(invocation -> {
      DenunciaPublicacao report = invocation.getArgument(0);
      report.setId(9L);
      return report;
    });

    var response = publicacaoService.denunciarPublicacao(
        42L,
        new CriarDenunciaPublicacaoRequest("  spam  "),
        userDetails
    );

    assertEquals(9L, response.id());
    assertEquals(42L, response.publicacaoId());
    assertEquals("spam", response.motivo());
    verify(denunciaRepository).save(any(DenunciaPublicacao.class));
  }

  @Test
  void allowsAdminsToDeletePublicationAndItsReportsAndComments() {
    member.setRole(UserRole.ADMIN);
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.findById(42L)).thenReturn(Optional.of(publication));

    publicacaoService.removerPublicacao(42L, userDetails);

    verify(denunciaRepository).deleteAllByPublicacao_Id(42L);
    verify(comentarioRepository).deleteAllByPublicacao_Id(42L);
    verify(publicacaoRepository).delete(publication);
  }

  @Test
  void rejectsReportAttemptsByThePublicationAuthor() {
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setAutor(member);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.findById(42L)).thenReturn(Optional.of(publication));

    ResponseStatusException error = assertThrows(
        ResponseStatusException.class,
        () -> publicacaoService.denunciarPublicacao(
            42L,
            new CriarDenunciaPublicacaoRequest("spam"),
            userDetails
        )
    );

    assertEquals(403, error.getStatusCode().value());
    verify(denunciaRepository, never()).save(any(DenunciaPublicacao.class));
  }

  @Test
  void rejectsDuplicateReportsFromTheSameMember() {
    User author = new User();
    author.setId(8L);
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setAutor(author);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(publicacaoRepository.findById(42L)).thenReturn(Optional.of(publication));
    when(denunciaRepository.existsByPublicacao_IdAndDenunciante_Id(42L, member.getId())).thenReturn(true);

    ResponseStatusException error = assertThrows(
        ResponseStatusException.class,
        () -> publicacaoService.denunciarPublicacao(
            42L,
            new CriarDenunciaPublicacaoRequest("spam"),
            userDetails
        )
    );

    assertEquals(409, error.getStatusCode().value());
    verify(denunciaRepository, never()).save(any(DenunciaPublicacao.class));
  }

  @Test
  void preventsRegularMembersFromDeletingPublications() {
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));

    ResponseStatusException error = assertThrows(
        ResponseStatusException.class,
        () -> publicacaoService.removerPublicacao(42L, userDetails)
    );

    assertEquals(403, error.getStatusCode().value());
    verify(publicacaoRepository, never()).delete(any(Publicacao.class));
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
