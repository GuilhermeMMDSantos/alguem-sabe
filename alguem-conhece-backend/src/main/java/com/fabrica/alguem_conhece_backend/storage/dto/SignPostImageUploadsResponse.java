package com.fabrica.alguem_conhece_backend.storage.dto;

import java.util.List;

public record SignPostImageUploadsResponse(
    String publishKey,
    List<SignedImageUpload> uploads
) {
  public record SignedImageUpload(
      String path,
      String uploadUrl,
      String publicUrl
  ) {}
}
