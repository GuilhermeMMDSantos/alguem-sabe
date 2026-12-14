package com.fabrica.alguem_conhece_backend.auth;

import com.fabrica.alguem_conhece_backend.auth.NumeroExisteException;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserRequest;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserResponse;
import com.fabrica.alguem_conhece_backend.auth.org.springframework.security.crypto.password.PasswordEncoder;

public class UserService{

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder){
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public CadastroUserResponse cadastrarUser(CadastroUserRequest request){
        if (userRepository.findByNumeroTelefone(request.numeroTelefone))
            throw new NumeroExisteException(""+ request.numeroTelefone + " já está cadastrado");
        User user = new User();
        user.setNumeroTelefone(request.numeroTelefone);
        user.setSenha(passwordEncoder.encode(request.senha));
        User userSaved = userRepository.save(user);
        return new CadastroUserResponse(
            userSaved.getId(),
            userSaved.getNumeroDoTelefone()
        );

    }


}