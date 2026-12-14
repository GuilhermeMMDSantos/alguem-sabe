package com.fabrica.alguem_conhece_backend.auth;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import com.fabrica.alguem_conhece_backend.auth.UserService;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserResponse;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserRequest;


@RestController
@RequestMapping("/api/auth")
public class UserController{

    private final UserService userService;

    public UserController(UserService userService){
        this.userService = userService;
    }

    @PostMapping("/cadastrar")
    public ResponseEntity<CadastroUserResponse> cadastrarUser(@Valid @RequestBody CadastroUserRequest request) {
        CadastroUserResponse response = userService.cadastrarUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}