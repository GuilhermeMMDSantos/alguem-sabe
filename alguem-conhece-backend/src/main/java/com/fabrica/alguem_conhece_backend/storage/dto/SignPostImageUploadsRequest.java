package com.fabrica.alguem_conhece_backend.storage.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SignPostImageUploadsRequest(
    @NotEmpty(message = "Seleciona pelo menos uma imagem.")
    @Size(max = 3, message = "Podes anexar no máximo 3 imagens por publicação.")
    List<@NotNull @Valid ImageMetadata> images
) {
  public record ImageMetadata(
      @NotNull
      @Pattern(
          regexp = "image/(jpeg|png|webp)",
          message = "Anexa imagens JPG, PNG ou WEBP."
      )
      String contentType,
      @Positive(message = "O tamanho da imagem deve ser maior que zero.")
      @Max(value = 1024 * 1024, message = "Cada imagem deve ter no máximo 1 MB.")
      long sizeBytes
  ) {}
}
