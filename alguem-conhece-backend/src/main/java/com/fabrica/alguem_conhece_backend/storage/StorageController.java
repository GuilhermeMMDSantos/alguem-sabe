package com.fabrica.alguem_conhece_backend.storage;

import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsRequest;
import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/storage")
@RequiredArgsConstructor
public class StorageController {
  private final SupabaseStorageService supabaseStorageService;

  @PostMapping("/post-images/upload-urls")
  public ResponseEntity<SignPostImageUploadsResponse> createPostImageUploadUrls(
      @Valid @RequestBody SignPostImageUploadsRequest request
  ) {
    return ResponseEntity.ok(supabaseStorageService.createSignedUploads(request));
  }

  /** Só administradores (ver SecurityConfig). */
  @PostMapping("/ad-images/upload-url")
  public ResponseEntity<SignPostImageUploadsResponse> createAdImageUploadUrl(
      @Valid @RequestBody SignPostImageUploadsRequest request
  ) {
    return ResponseEntity.ok(supabaseStorageService.createSignedAdUpload(request));
  }
}
