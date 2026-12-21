package com.fabrica.alguem_conhece_backend.auth;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserResponse;
import com.fabrica.alguem_conhece_backend.auth.dto.CadastroUserRequest;
import com.fabrica.alguem_conhece_backend.auth.dto.LoginRequest;
import com.fabrica.alguem_conhece_backend.auth.dto.LoginResponse;
import com.fabrica.alguem_conhece_backend.jwt.JwtService;


@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class UserController{

    private final UserService userService;
    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;
    private final JwtService jwtService;

    @PostMapping("/cadastrar")
    public ResponseEntity<CadastroUserResponse> cadastrarUser(@Valid @RequestBody CadastroUserRequest request) {
        CadastroUserResponse response = userService.cadastrarUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(request.numeroTelefone(), request.senha()));

        UserDetails userDetails = userDetailsService.loadUserByUsername(request.numeroTelefone());
        String token = jwtService.generateToken(userDetails);

        String role = userDetails.getAuthorities().iterator().next().getAuthority()
            .replaceFirst("^ROLE_", "");
        return ResponseEntity.ok(new LoginResponse(token, "Bearer", role));
    }
}