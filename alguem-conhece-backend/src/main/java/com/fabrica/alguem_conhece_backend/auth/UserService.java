package com.fabrica.alguem_conhece_backend.auth;

import java.util.List;
import java.util.Locale;
import java.util.concurrent.ThreadLocalRandom;
import java.util.regex.Pattern;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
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

    private static final Pattern NOME_VALIDO = Pattern.compile("[a-z0-9_]{3,20}");
    private static final Pattern MUITOS_DIGITOS = Pattern.compile("[0-9]{7,}");
    private static final List<String> RESERVADOS = List.of("admin", "suporte", "alguemconhece");

    /** Guardado em minúsculas, para "Maria" e "maria" serem o mesmo nome. */
    private String validarNome(String pedido, String numeroTelefone) {
        String nome = pedido.trim().toLowerCase(Locale.ROOT);
        if (!NOME_VALIDO.matcher(nome).matches()) {
            throw erro(HttpStatus.BAD_REQUEST, "O nome de utilizador deve ter 3 a 20 letras, números ou _.");
        }
        String junto = nome.replace("_", "");
        if (junto.contains(numeroTelefone) || MUITOS_DIGITOS.matcher(junto).find()) {
            throw erro(HttpStatus.BAD_REQUEST, "O nome de utilizador não pode conter o número de telefone.");
        }
        if (RESERVADOS.stream().anyMatch(junto::contains)) {
            throw erro(HttpStatus.BAD_REQUEST, "Esse nome de utilizador é reservado.");
        }
        if (userRepository.existsByNomeUtilizador(nome)) {
            throw erro(HttpStatus.CONFLICT, "Esse nome de utilizador já está em uso.");
        }
        return nome;
    }

    private String nomeLivre() {
        String nome;
        do {
            nome = "membro" + ThreadLocalRandom.current().nextInt(1000, 1_000_000);
        } while (userRepository.existsByNomeUtilizador(nome));
        return nome;
    }

    /** Dá um nome às contas criadas antes de haver nomes de utilizador. */
    @EventListener(ApplicationReadyEvent.class)
    public void atribuirNomesEmFalta() {
        for (User user : userRepository.findAllByNomeUtilizadorIsNull()) {
            user.setNomeUtilizador(nomeLivre());
            userRepository.save(user);
        }
    }

    private static ResponseStatusException erro(HttpStatus status, String mensagem) {
        return new ResponseStatusException(status, mensagem);
    }

    public CadastroUserResponse cadastrarUser(CadastroUserRequest request){
        if (userRepository.existsByNumeroTelefone(request.numeroTelefone()))
            throw new NumeroExisteException(""+ request.numeroTelefone() + " já está cadastrado");
        String nome = request.nomeUtilizador() == null || request.nomeUtilizador().isBlank()
            ? nomeLivre()
            : validarNome(request.nomeUtilizador(), request.numeroTelefone());
        User user = new User();
        user.setNomeUtilizador(nome);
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