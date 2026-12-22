package com.fabrica.alguem_conhece_backend.auth;

import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserRequest;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void deveCadastrarUsuarioComDadosCorretos() {
        CadastroUserRequest request = new CadastroUserRequest("912345678", "senha123", null);
        User usuarioSalvo = new User();
        usuarioSalvo.setId(1L);
        usuarioSalvo.setNumeroTelefone(request.numeroTelefone());

        when(userRepository.existsByNumeroTelefone(request.numeroTelefone())).thenReturn(false);
        when(passwordEncoder.encode(request.senha())).thenReturn("senha-criptografada");
        when(userRepository.save(any(User.class))).thenReturn(usuarioSalvo);

        CadastroUserResponse response = userService.cadastrarUser(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());

        User usuarioCapturado = userCaptor.getValue();
        assertEquals(request.numeroTelefone(), usuarioCapturado.getNumeroTelefone());
        assertEquals("senha-criptografada", usuarioCapturado.getSenha());
        assertEquals(UserRole.USER, usuarioCapturado.getRole());
        assertEquals(1L, response.id());
        assertEquals(request.numeroTelefone(), response.numeroDoTelefone());
    }

    @Test
    void deveLancarExcecaoQuandoTelefoneJaEstaCadastrado() {
        String numeroTelefone = "912345678";
        CadastroUserRequest request = new CadastroUserRequest(numeroTelefone, "senha123", null);

        when(userRepository.existsByNumeroTelefone(numeroTelefone)).thenReturn(true);

        NumeroExisteException exception = assertThrows(
            NumeroExisteException.class,
            () -> userService.cadastrarUser(request)
        );

        assertEquals(numeroTelefone + " já está cadastrado", exception.getMessage());
        verify(passwordEncoder, never()).encode(any());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void recusaNomeComNumeroDeTelefoneOuReservado() {
        for (String nome : new String[] {"ana_912345678", "Ad_min", "ab"}) {
            assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> userService.cadastrarUser(new CadastroUserRequest("912345678", "senha123", nome))
            );
        }
        verify(userRepository, never()).save(any(User.class));
    }
}
