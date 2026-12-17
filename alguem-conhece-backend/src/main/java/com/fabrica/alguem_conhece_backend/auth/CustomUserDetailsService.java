package com.fabrica.alguem_conhece_backend.auth;

import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService{
    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String numeroTelefone){
        User user = userRepository.findByNumeroTelefone(numeroTelefone)
        .orElseThrow(() -> new UsernameNotFoundException("User inexistente"));

        return org.springframework.security.core.userdetails.User.builder()
         .username(user.getNumeroTelefone())
                .password(user.getSenha())
                .authorities("ROLE_" + user.getRole().name())
                .build();
    }
}