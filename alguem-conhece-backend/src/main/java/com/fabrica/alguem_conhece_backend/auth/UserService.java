package com.fabrica.alguem_conhece_backend.auth;

import com.fabrica.alguem_conhece_backend.auth.NumeroExisteException;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserRequest;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService{

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder){
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public CadastroUserResponse cadastrarUser(CadastroUserRequest request){
        if (userRepository.existsByNumeroTelefone(request.numeroTelefone()))
            throw new NumeroExisteException(""+ request.numeroTelefone() + " já está cadastrado");
        User user = new User();
        user.setNumeroTelefone(request.numeroTelefone());
        user.setSenha(passwordEncoder.encode(request.senha()));
        user.setRole(UserRole.USER);
        User userSaved = userRepository.save(user);
        return new CadastroUserResponse(
            userSaved.getId(),
            userSaved.getNumeroTelefone()
        );

    }


}