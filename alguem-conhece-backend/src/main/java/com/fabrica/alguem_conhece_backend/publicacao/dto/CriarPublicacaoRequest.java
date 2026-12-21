package com.fabrica.alguem_conhece_backend.publicacao.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record CriarPublicacaoRequest(
    @NotBlank(message = "Indica o que procuras.")
    @Size(max = 120, message = "A pergunta deve ter no máximo 120 caracteres.")
    String titulo,
    @NotBlank(message = "Acrescenta alguns detalhes à publicação.")
    @Size(max = 700, message = "Os detalhes devem ter no máximo 700 caracteres.")
    String detalhes,
    @Size(max = 60, message = "A localização deve ter no máximo 60 caracteres.")
    String localizacao,
    @NotNull(message = "A lista de imagens é obrigatória.")
    @Size(max = 3, message = "Podes anexar no máximo 3 imagens por publicação.")
    List<@NotBlank String> imagens
) {}
