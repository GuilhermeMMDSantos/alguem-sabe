package com.fabrica.alguem_conhece_backend.notificacao;

import com.fabrica.alguem_conhece_backend.notificacao.dto.NotificacaoResponse;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificacaoController {
  private final NotificacaoService notificacaoService;

  public NotificacaoController(NotificacaoService notificacaoService) {
    this.notificacaoService = notificacaoService;
  }

  @GetMapping
  public List<NotificacaoResponse> listar(@AuthenticationPrincipal UserDetails userDetails) {
    return notificacaoService.listar(userDetails);
  }

  @PutMapping("/read-all")
  public ResponseEntity<Void> marcarTodasComoLidas(
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    notificacaoService.marcarTodasComoLidas(userDetails);
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/{notificacaoId}/read")
  public ResponseEntity<Void> marcarComoLida(
      @PathVariable Long notificacaoId,
      @AuthenticationPrincipal UserDetails userDetails
  ) {
    notificacaoService.marcarComoLida(notificacaoId, userDetails);
    return ResponseEntity.noContent().build();
  }
}
