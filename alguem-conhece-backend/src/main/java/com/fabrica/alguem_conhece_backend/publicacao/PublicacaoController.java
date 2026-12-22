package com.fabrica.alguem_conhece_backend.publicacao;

import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.ComentarioDoUtilizadorResponse;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarComentarioRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarDenunciaPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.CriarPublicacaoRequest;
import com.fabrica.alguem_conhece_backend.publicacao.dto.DenunciaPublicacaoResponse;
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
  public List<PublicacaoResponse> listarPublicacoes(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarPublicacoes(userDetails);
  }

  @GetMapping("/pending")
  public List<PublicacaoResponse> listarPublicacoesPendentes(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarPublicacoesPendentes(userDetails);
  }

  @PutMapping("/{publicacaoId}/approve")
  public ResponseEntity<Void> aprovarPublicacao(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.aprovarPublicacao(publicacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{publicacaoId}/reject")
  public ResponseEntity<Void> reprovarPublicacao(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.reprovarPublicacao(publicacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/mine")
  public List<PublicacaoResponse> listarMinhasPublicacoes(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarMinhasPublicacoes(userDetails);
  }

  @GetMapping("/mine/comments")
  public List<ComentarioDoUtilizadorResponse> listarMeusComentarios(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarMeusComentarios(userDetails);
  }

  @GetMapping("/following")
  public List<Long> listarPublicacoesAcompanhadas(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarPublicacoesAcompanhadas(userDetails);
  }

  @GetMapping("/comments/pending")
  public List<ComentarioDoUtilizadorResponse> listarPendentes(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarPendentes(userDetails);
  }

  @PutMapping("/{publicacaoId}/comments/{comentarioId}/approve")
  public ResponseEntity<Void> aprovarComentario(
      @PathVariable Long publicacaoId,
      @PathVariable Long comentarioId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.aprovarComentario(publicacaoId, comentarioId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{publicacaoId}/follow")
  public ResponseEntity<Void> acompanharPublicacao(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.acompanharPublicacao(publicacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping("/{publicacaoId}/follow")
  public ResponseEntity<Void> deixarDeAcompanharPublicacao(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.deixarDeAcompanharPublicacao(publicacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/reports")
  public List<DenunciaPublicacaoResponse> listarDenuncias(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return publicacaoService.listarDenuncias(userDetails);
  }

  @PostMapping
  public ResponseEntity<PublicacaoResponse> criarPublicacao(
      @Valid @RequestBody CriarPublicacaoRequest request,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(publicacaoService.criarPublicacao(request, userDetails));
  }

  @DeleteMapping("/{publicacaoId}")
  public ResponseEntity<Void> removerPublicacao(
      @PathVariable Long publicacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    publicacaoService.removerPublicacao(publicacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{publicacaoId}/reports")
  public ResponseEntity<DenunciaPublicacaoResponse> denunciarPublicacao(
      @PathVariable Long publicacaoId,
      @Valid @RequestBody CriarDenunciaPublicacaoRequest request,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(publicacaoService.denunciarPublicacao(publicacaoId, request, userDetails));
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
