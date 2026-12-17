package com.fabrica.alguem_conhece_backend.auth;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CustomUserDetailsService customUserDetailsService;

    @Test
    void deveCarregarUsuarioQuandoTelefoneExiste() {
        String numeroTelefone = "912345678";
        User usuario = new User();
        usuario.setNumeroTelefone(numeroTelefone);
        usuario.setSenha("senha-criptografada");
        usuario.setRole(UserRole.USER);

        when(userRepository.findByNumeroTelefone(numeroTelefone))
            .thenReturn(Optional.of(usuario));

        UserDetails userDetails = customUserDetailsService.loadUserByUsername(numeroTelefone);

        assertEquals(numeroTelefone, userDetails.getUsername());
        assertEquals("senha-criptografada", userDetails.getPassword());
        assertTrue(userDetails.getAuthorities().stream()
            .anyMatch(authority -> authority.getAuthority().equals("ROLE_USER")));
        verify(userRepository).findByNumeroTelefone(numeroTelefone);
    }

    @Test
    void deveLancarExcecaoQuandoUsuarioNaoExiste() {
        String numeroTelefone = "912345678";

        when(userRepository.findByNumeroTelefone(numeroTelefone))
            .thenReturn(Optional.empty());

        UsernameNotFoundException exception = assertThrows(
            UsernameNotFoundException.class,
            () -> customUserDetailsService.loadUserByUsername(numeroTelefone)
        );

        assertEquals("User inexistente", exception.getMessage());
        verify(userRepository).findByNumeroTelefone(numeroTelefone);
    }
}
