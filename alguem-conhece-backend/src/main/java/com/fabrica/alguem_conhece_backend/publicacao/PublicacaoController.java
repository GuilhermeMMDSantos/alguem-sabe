package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.PublicacaoResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/posts")
public class PublicacaoController {
  private final PublicacaoService publicacaoService;

  public PublicacaoController(PublicacaoService publicacaoService) {
    this.publicacaoService = publicacaoService;
  }

  @GetMapping
  public List<PublicacaoResponse> listarPublicacoes() {
    return publicacaoService.listarPublicacoes();
  }

  @PostMapping
  public ResponseEntity<PublicacaoResponse> criarPublicacao(
      @Valid @RequestBody CriarPublicacaoRequest request,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(publicacaoService.criarPublicacao(request, userDetails));
  }

  @GetMapping("/{publicacaoId}/comments")
  public List<ComentarioResponse> listarComentarios(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarComentarios(publicacaoId, userDetails);
  }

  @PostMapping("/{publicacaoId}/comments")
  public ResponseEntity<ComentarioResponse> criarComentario(
      @PathVariable Long publicacaoId,
      @Valid @RequestBody CriarComentarioRequest request,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(publicacaoService.criarComentario(publicacaoId, request, userDetails));
  }

  @PutMapping("/{publicacaoId}/comments/{comentarioId}/approve")
  public ComentarioResponse aprovarComentario(
      @PathVariable Long publicacaoId,
      @PathVariable Long comentarioId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.aprovarComentario(publicacaoId, comentarioId, userDetails);
  }

  @DeleteMapping("/{publicacaoId}/comments/{comentarioId}")
  public ResponseEntity<Void> removerComentario(
      @PathVariable Long publicacaoId,
      @PathVariable Long comentarioId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.removerComentario(publicacaoId, comentarioId, userDetails);
    return ResponseEntity.noContent().build();
  }
}
