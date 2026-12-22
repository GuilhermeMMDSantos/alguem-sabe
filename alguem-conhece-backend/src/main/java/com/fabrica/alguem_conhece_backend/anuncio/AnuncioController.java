package com.fabrica.alguem_conhece_backend.anuncio;

import com.fabrica.alguem_conhece_backend.storage.SupabaseStorageService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Espaços publicitários. A escrita é só para administradores (ver SecurityConfig). */
@RestController
@RequestMapping("/api/ads")
@RequiredArgsConstructor
public class AnuncioController {
  private static final Set<String> POSICOES = Set.of("direita");

  private final AnuncioRepository repository;
  private final SupabaseStorageService storageService;

  public record AnuncioRequest(@NotBlank(message = "Falta a imagem do anúncio.") String imagem) {}

  public record LigacaoRequest(
      @NotNull
      @Size(max = 512)
      @Pattern(regexp = "^$|^https?://\\S+$", message = "A ligação deve começar por http:// ou https://.")
      String ligacao
  ) {}

  public record Estatistica(String posicao, long visualizacoes, long cliques) {}

  /** A ligação vai na chave "<posição>Ligacao", ao lado da imagem. */
  @GetMapping
  public Map<String, String> listar() {
    Map<String, String> anuncios = new HashMap<>();
    for (Anuncio anuncio : repository.findAll()) {
      anuncios.put(anuncio.getPosicao(), anuncio.getImagem());
      if (anuncio.getLigacao() != null) {
        anuncios.put(anuncio.getPosicao() + "Ligacao", anuncio.getLigacao());
      }
    }
    return anuncios;
  }

  @GetMapping("/stats")
  public List<Estatistica> estatisticas() {
    return repository.findAll().stream()
        .map(a -> new Estatistica(a.getPosicao(), a.getVisualizacoes(), a.getCliques()))
        .toList();
  }

  @PostMapping("/{posicao}/view")
  public ResponseEntity<Void> visualizacao(@PathVariable String posicao) {
    validarPosicao(posicao);
    repository.contarVisualizacao(posicao);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{posicao}/click")
  public ResponseEntity<Void> clique(@PathVariable String posicao) {
    validarPosicao(posicao);
    repository.contarClique(posicao);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{posicao}/link")
  public ResponseEntity<Void> definirLigacao(
      @PathVariable String posicao,
      @Valid @RequestBody LigacaoRequest request
  ) {
    validarPosicao(posicao);
    Anuncio anuncio = repository.findById(posicao)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Adiciona primeiro a imagem."));
    anuncio.setLigacao(request.ligacao().isBlank() ? null : request.ligacao());
    repository.save(anuncio);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{posicao}")
  public ResponseEntity<Void> definir(
      @PathVariable String posicao,
      @Valid @RequestBody AnuncioRequest request
  ) {
    validarPosicao(posicao);
    storageService.validatePublicAdImageUrl(request.imagem());
    repository.save(new Anuncio(posicao, request.imagem()));
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{posicao}")
  public ResponseEntity<Void> remover(@PathVariable String posicao) {
    validarPosicao(posicao);
    repository.deleteById(posicao);
    return ResponseEntity.noContent().build();
  }

  private void validarPosicao(String posicao) {
    if (!POSICOES.contains(posicao)) {
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Espaço publicitário inexistente.");
    }
  }
}
