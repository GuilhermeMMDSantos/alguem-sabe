package com.fabrica.alguem_conhece_backend.notificacao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.Publicacao;
import java.time.LocalDateTime;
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
class NotificacaoServiceTest {
  private static final String PHONE = "912345678";

  @Mock
  private NotificacaoRepository notificacaoRepository;

  @Mock
  private UserRepository userRepository;

  @InjectMocks
  private NotificacaoService notificacaoService;

  private User member;
  private UserDetails userDetails;

  @BeforeEach
  void setUp() {
    member = user(7L, PHONE, UserRole.USER);
    userDetails = org.springframework.security.core.userdetails.User.withUsername(PHONE)
        .password("unused")
        .authorities("ROLE_USER")
        .build();
  }

  private static User user(Long id, String phone, UserRole role) {
    User user = new User();
    user.setId(id);
    user.setNumeroTelefone(phone);
    user.setRole(role);
    return user;
  }

  private static Publicacao publication(User author) {
    Publicacao publication = new Publicacao();
    publication.setId(42L);
    publication.setTitulo("Procuro um técnico");
    publication.setAutor(author);
    return publication;
  }

  @SuppressWarnings("unchecked")
  private List<Notificacao> savedNotifications() {
    ArgumentCaptor<Iterable<Notificacao>> captor = ArgumentCaptor.forClass(Iterable.class);
    verify(notificacaoRepository).saveAll(captor.capture());
    return (List<Notificacao>) List.copyOf((java.util.Collection<Notificacao>) captor.getValue());
  }

  @Test
  void tellsTheQuestionOwnerAndFollowersApartAndSkipsTheCommenter() {
    User author = user(8L, "923000001", UserRole.USER);
    User follower = user(9L, "923000002", UserRole.USER);

    notificacaoService.notificarNovoComentario(
        publication(author),
        member,
        List.of(author, follower, member, follower)
    );

    List<Notificacao> saved = savedNotifications();
    assertEquals(2, saved.size());
    assertEquals(author, saved.get(0).getDestinatario());
    assertEquals("Alguém respondeu à tua pergunta: «Procuro um técnico»", saved.get(0).getMensagem());
    assertEquals(follower, saved.get(1).getDestinatario());
    assertTrue(saved.get(1).getMensagem().startsWith("Há uma nova resposta numa pergunta que acompanhas"));
    assertEquals(TipoNotificacao.NOVO_COMENTARIO, saved.get(1).getTipo());
    assertFalse(saved.get(1).isLida());
  }

  @Test
  void savesNothingWhenThereIsNobodyToNotify() {
    notificacaoService.notificarNovoComentario(publication(member), member, List.of(member));

    verify(notificacaoRepository, never()).saveAll(anyIterable());
  }

  @Test
  void notifiesEveryAdminWithThePhoneNumberOfTheUserWhoReachedTheMilestone() {
    User admin1 = user(1L, "900000001", UserRole.ADMIN);
    User admin2 = user(2L, "900000002", UserRole.ADMIN);
    when(userRepository.findAllByRole(UserRole.ADMIN)).thenReturn(List.of(admin1, admin2));

    notificacaoService.notificarAdminsMarco(member, 10);

    List<Notificacao> saved = savedNotifications();
    assertEquals(2, saved.size());
    assertEquals(TipoNotificacao.MARCO_COMENTARIOS, saved.get(0).getTipo());
    assertTrue(saved.get(0).getMensagem().contains(PHONE));
    assertTrue(saved.get(0).getMensagem().contains("10 publicações"));
    assertEquals(List.of(admin1, admin2), saved.stream().map(Notificacao::getDestinatario).toList());
  }

  @Test
  void truncatesVeryLongTitles() {
    Publicacao publication = publication(null);
    publication.setTitulo("x".repeat(200));
    User follower = user(9L, "923000002", UserRole.USER);

    notificacaoService.notificarNovoComentario(publication, member, List.of(follower));

    assertTrue(savedNotifications().getFirst().getMensagem().length() < 200);
  }

  @Test
  void listsOnlyTheAuthenticatedUsersNotifications() {
    Notificacao notificacao = new Notificacao();
    notificacao.setId(3L);
    notificacao.setTipo(TipoNotificacao.NOVO_COMENTARIO);
    notificacao.setMensagem("Olá");
    notificacao.setPublicacao(publication(null));
    notificacao.setCriadaEm(LocalDateTime.of(2026, 12, 21, 12, 0));
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(notificacaoRepository.findTop50ByDestinatario_IdOrderByCriadaEmDesc(member.getId()))
        .thenReturn(List.of(notificacao));

    var response = notificacaoService.listar(userDetails);

    assertEquals(1, response.size());
    assertEquals(42L, response.getFirst().publicacaoId());
    assertFalse(response.getFirst().lida());
  }

  @Test
  void marksOwnNotificationAsReadAndRejectsSomeoneElses() {
    Notificacao notificacao = new Notificacao();
    notificacao.setId(3L);
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));
    when(notificacaoRepository.findByIdAndDestinatario_Id(3L, member.getId())).thenReturn(Optional.of(notificacao));
    when(notificacaoRepository.findByIdAndDestinatario_Id(4L, member.getId())).thenReturn(Optional.empty());

    notificacaoService.marcarComoLida(3L, userDetails);
    assertTrue(notificacao.isLida());

    ResponseStatusException error = assertThrows(
        ResponseStatusException.class,
        () -> notificacaoService.marcarComoLida(4L, userDetails)
    );
    assertEquals(404, error.getStatusCode().value());
  }

  @Test
  void marksEverythingAsReadForTheAuthenticatedUser() {
    when(userRepository.findByNumeroTelefone(PHONE)).thenReturn(Optional.of(member));

    notificacaoService.marcarTodasComoLidas(userDetails);

    verify(notificacaoRepository).marcarTodasComoLidas(member.getId());
  }
}
