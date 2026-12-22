package com.fabrica.alguem_conhece_backend.storage;

import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsRequest;
import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsResponse;
import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsResponse.SignedImageUpload;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SupabaseStorageService {
  private static final long MAX_POST_IMAGE_SIZE_BYTES = 1024 * 1024;
  private static final int MAX_POST_IMAGES = 3;

  private final String supabaseUrl;
  private final String bucket;
  private final String secretKey;
  private final String publishKey;
  private final RestClient restClient;

  public SupabaseStorageService(
      @Value("${storage.supabase.url:}") String supabaseUrl,
      @Value("${storage.supabase.bucket:post-images}") String bucket,
      @Value("${storage.supabase.key-secret:}") String secretKey,
      @Value("${storage.supabase.key-publish:}") String publishKey,
      RestClient.Builder restClientBuilder
  ) {
    this.supabaseUrl = supabaseUrl.replaceAll("/+$", "");
    this.bucket = bucket;
    this.secretKey = secretKey;
    this.publishKey = publishKey;
    this.restClient = restClientBuilder.build();
  }

  public SignPostImageUploadsResponse createSignedUploads(SignPostImageUploadsRequest request) {
    ensureConfiguration();
    if (request.images().size() > MAX_POST_IMAGES) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Podes anexar no máximo 3 imagens por publicação."
      );
    }

    long totalSize = request.images().stream()
        .mapToLong(SignPostImageUploadsRequest.ImageMetadata::sizeBytes)
        .sum();
    if (totalSize > MAX_POST_IMAGE_SIZE_BYTES) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "As imagens não podem ultrapassar 1 MB no total."
      );
    }

    List<SignedImageUpload> uploads = new ArrayList<>();
    for (SignPostImageUploadsRequest.ImageMetadata image : request.images()) {
      String path = "posts/" + UUID.randomUUID() + "." + extensionFor(image.contentType());
      uploads.add(createSignedUpload(path));
    }
    return new SignPostImageUploadsResponse(publishKey, uploads);
  }

  public SignPostImageUploadsResponse createSignedAdUpload(SignPostImageUploadsRequest request) {
    ensureConfiguration();
    if (request.images().size() != 1) {
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Envia uma imagem de cada vez.");
    }
    String path = "ads/" + UUID.randomUUID() + "." + extensionFor(request.images().getFirst().contentType());
    return new SignPostImageUploadsResponse(publishKey, List.of(createSignedUpload(path)));
  }

  public void validatePublicAdImageUrl(String imageUrl) {
    validatePublicImageUrls(List.of(imageUrl), "ads");
  }

  public void validatePublicPostImageUrls(List<String> imageUrls) {
    if (imageUrls.size() > MAX_POST_IMAGES) {
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Podes anexar no máximo 3 imagens por publicação."
      );
    }
    validatePublicImageUrls(imageUrls, "posts");
  }

  private void validatePublicImageUrls(List<String> imageUrls, String folder) {
    if (imageUrls.isEmpty()) return;
    ensureConfiguration();

    String expectedPath = "/storage/v1/object/public/" + bucket + "/" + folder + "/";
    String projectHost = URI.create(supabaseUrl).getHost();
    for (String imageUrl : imageUrls) {
      URI uri;
      try {
        uri = URI.create(imageUrl);
      } catch (IllegalArgumentException exception) {
        throw invalidImageUrl();
      }

      String filePath = uri.getPath();
      boolean validImagePath = filePath != null
          && filePath.startsWith(expectedPath)
          && filePath.substring(expectedPath.length()).matches("[a-f0-9-]+\\.(jpg|png|webp)");
      if (!"https".equalsIgnoreCase(uri.getScheme())
          || uri.getHost() == null
          || !uri.getHost().equalsIgnoreCase(projectHost)
          || uri.getPort() != -1
          || uri.getQuery() != null
          || uri.getFragment() != null
          || !validImagePath) {
        throw invalidImageUrl();
      }
    }
  }

  private SignedImageUpload createSignedUpload(String path) {
    String signingUrl = supabaseUrl
        + "/storage/v1/object/upload/sign/"
        + bucket
        + "/"
        + path;
    SignedUrlResponse response;
    try {
      response = restClient.post()
          .uri(URI.create(signingUrl))
          .header("apikey", secretKey)
          .contentType(MediaType.APPLICATION_JSON)
          .body(Map.of())
          .retrieve()
          .body(SignedUrlResponse.class);
    } catch (RestClientException exception) {
      throw new ResponseStatusException(
          HttpStatus.BAD_GATEWAY,
          "Não foi possível preparar o envio da imagem para o Supabase.",
          exception
      );
    }

    if (response == null || response.url() == null || response.url().isBlank()) {
      throw new ResponseStatusException(
          HttpStatus.BAD_GATEWAY,
          "O Supabase não devolveu uma URL de envio válida."
      );
    }

    String uploadUrl = toAbsoluteUploadUrl(response.url());
    String publicUrl = supabaseUrl
        + "/storage/v1/object/public/"
        + bucket
        + "/"
        + path;
    return new SignedImageUpload(path, uploadUrl, publicUrl);
  }

  private String toAbsoluteUploadUrl(String signedPath) {
    String absoluteUrl;
    if (signedPath.startsWith("https://")) {
      absoluteUrl = signedPath;
    } else if (signedPath.startsWith("/storage/v1/")) {
      absoluteUrl = supabaseUrl + signedPath;
    } else {
      absoluteUrl = supabaseUrl + "/storage/v1/"
          + (signedPath.startsWith("/") ? signedPath.substring(1) : signedPath);
    }

    URI signedUri = URI.create(absoluteUrl);
    URI projectUri = URI.create(supabaseUrl);
    if (!"https".equalsIgnoreCase(signedUri.getScheme())
        || !projectUri.getHost().equalsIgnoreCase(signedUri.getHost())) {
      throw new ResponseStatusException(
          HttpStatus.BAD_GATEWAY,
          "O Supabase devolveu uma URL de envio inválida."
      );
    }
    return absoluteUrl;
  }

  private void ensureConfiguration() {
    if (supabaseUrl.isBlank()
        || bucket.isBlank()
        || secretKey.isBlank()
        || publishKey.isBlank()) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Configura o URL, o bucket e as chaves do Supabase Storage no backend."
      );
    }
    // A chave "publish" é enviada ao browser: nunca pode ser a secreta.
    if (publishKey.startsWith("sb_secret_") || secretKey.startsWith("sb_publishable_")) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "As chaves do Supabase estão trocadas na configuração do servidor."
      );
    }
    URI projectUri;
    try {
      projectUri = URI.create(supabaseUrl);
    } catch (IllegalArgumentException exception) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "O URL do Supabase Storage não está configurado corretamente.",
          exception
      );
    }
    if (!"https".equalsIgnoreCase(projectUri.getScheme()) || projectUri.getHost() == null) {
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "O URL do Supabase Storage deve começar por https://."
      );
    }
  }

  private String extensionFor(String contentType) {
    return switch (contentType) {
      case "image/jpeg" -> "jpg";
      case "image/png" -> "png";
      case "image/webp" -> "webp";
      default -> throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Anexa imagens JPG, PNG ou WEBP."
      );
    };
  }

  private ResponseStatusException invalidImageUrl() {
    return new ResponseStatusException(
        HttpStatus.BAD_REQUEST,
        "As imagens da publicação devem pertencer ao bucket configurado."
    );
  }

  private record SignedUrlResponse(String url) {}
}
