package com.fabrica.alguem_conhece_backend.comprovativo;

import com.fabrica.alguem_conhece_backend.auth.User;
import com.fabrica.alguem_conhece_backend.auth.UserRepository;
import com.fabrica.alguem_conhece_backend.auth.UserRole;
import com.fabrica.alguem_conhece_backend.publicacao.ComentarioRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Comprovativos de pagamento. Só /mine é para todos; o resto é do admin (ver SecurityConfig). */
@RestController
@RequestMapping("/api/receipts")
@RequiredArgsConstructor
public class ComprovativoController {
  private static final int PUBLICACOES_POR_MARCO = 10;

  private final ComprovativoRepository repository;
  private final UserRepository userRepository;
  private final ComentarioRepository comentarioRepository;

  public record ComprovativoResponse(Long id, int marco, String imagem, LocalDateTime criadaEm) {}

  public record PagamentoPendente(String numeroTelefone, long publicacoes, int marco) {}

  public record CriarComprovativoRequest(
      @NotBlank(message = "Indica o utilizador.") String numeroTelefone,
      @NotNull(message = "Falta a imagem do comprovativo.")
      @Size(max = 1_500_000, message = "A imagem deve ter no máximo 1 MB.")
      @Pattern(
          regexp = "data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+",
          message = "Anexa uma imagem JPG, PNG ou WEBP."
      )
      String imagem
  ) {}

  @GetMapping("/mine")
  public List<ComprovativoResponse> meus(@AuthenticationPrincipal UserDetails userDetails) {
    User user = porTelefone(userDetails.getUsername());
    return repository.findAllByUtilizador_IdOrderByMarcoDesc(user.getId()).stream()
        .map(c -> new ComprovativoResponse(c.getId(), c.getMarco(), c.getImagem(), c.getCriadaEm()))
        .toList();
  }

  /** Utilizadores com pelo menos uma recompensa ainda sem comprovativo. */
  @GetMapping("/pending")
  public List<PagamentoPendente> pendentes() {
    return userRepository.findAllByRole(UserRole.USER).stream()
        .map(this::pendenteDe)
        .filter(p -> p.publicacoes() >= (long) p.marco() * PUBLICACOES_POR_MARCO)
        .toList();
  }

  @PostMapping
  @Transactional
  public ResponseEntity<Void> registar(@Valid @RequestBody CriarComprovativoRequest request) {
    User user = porTelefone(request.numeroTelefone());
    PagamentoPendente pendente = pendenteDe(user);
    if (pendente.publicacoes() < (long) pendente.marco() * PUBLICACOES_POR_MARCO) {
      throw new ResponseStatusException(HttpStatus.CONFLICT, "Este utilizador não tem pagamentos pendentes.");
    }
    Comprovativo comprovativo = new Comprovativo();
    comprovativo.setUtilizador(user);
    comprovativo.setMarco(pendente.marco());
    comprovativo.setImagem(request.imagem());
    repository.save(comprovativo);
    return ResponseEntity.status(HttpStatus.CREATED).build();
  }

  private PagamentoPendente pendenteDe(User user) {
    return new PagamentoPendente(
        user.getNumeroTelefone(),
        comentarioRepository.contarPublicacoesComentadasPor(user.getId()),
        (int) repository.countByUtilizador_Id(user.getId()) + 1
    );
  }

  private User porTelefone(String numeroTelefone) {
    return userRepository.findByNumeroTelefone(numeroTelefone)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilizador não encontrado."));
  }
}
