package com.fabrica.alguem_conhece_backend.storage;

import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsRequest;
import com.fabrica.alguem_conhece_backend.storage.dto.SignPostImageUploadsResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

class SupabaseStorageServiceTest {
  @Test
  void createsSignedUploadUrlWithoutReturningTheSecretKey() {
    RestClient.Builder restClientBuilder = RestClient.builder();
    MockRestServiceServer server = MockRestServiceServer.bindTo(restClientBuilder).build();
    server.expect(requestTo(startsWith(
            "https://project.supabase.co/storage/v1/object/upload/sign/post-images/posts/")))
        .andExpect(method(HttpMethod.POST))
        .andExpect(header("apikey", "sb_secret_test"))
        .andRespond(withSuccess(
            "{\"url\":\"/object/upload/sign/post-images/posts/image.png?token=signed-token\"}",
            MediaType.APPLICATION_JSON
        ));
    SupabaseStorageService service = new SupabaseStorageService(
        "https://project.supabase.co",
        "post-images",
        "sb_secret_test",
        "sb_publishable_test",
        restClientBuilder
    );

    SignPostImageUploadsResponse response = service.createSignedUploads(
        new SignPostImageUploadsRequest(List.of(
            new SignPostImageUploadsRequest.ImageMetadata("image/png", 1024 * 1024)
        ))
    );

    assertEquals("sb_publishable_test", response.publishKey());
    assertEquals(1, response.uploads().size());
    assertTrue(response.uploads().getFirst().path().matches("posts/[a-f0-9-]+\\.png"));
    assertTrue(response.uploads().getFirst().uploadUrl().startsWith(
        "https://project.supabase.co/storage/v1/object/upload/sign/post-images/posts/"
    ));
    assertTrue(response.uploads().getFirst().uploadUrl().endsWith("?token=signed-token"));
    assertTrue(response.uploads().getFirst().publicUrl().startsWith(
        "https://project.supabase.co/storage/v1/object/public/post-images/posts/"
    ));
    server.verify();
  }

  @Test
  void rejectsCombinedImageSizeAboveOneMegabyteBeforeRequestingUrls() {
    RestClient.Builder restClientBuilder = RestClient.builder();
    MockRestServiceServer server = MockRestServiceServer.bindTo(restClientBuilder).build();
    SupabaseStorageService service = new SupabaseStorageService(
        "https://project.supabase.co",
        "post-images",
        "sb_secret_test",
        "sb_publishable_test",
        restClientBuilder
    );
    SignPostImageUploadsRequest request = new SignPostImageUploadsRequest(List.of(
        new SignPostImageUploadsRequest.ImageMetadata("image/png", 700 * 1024),
        new SignPostImageUploadsRequest.ImageMetadata("image/jpeg", 324 * 1024 + 1)
    ));

    ResponseStatusException exception = assertThrows(
        ResponseStatusException.class,
        () -> service.createSignedUploads(request)
    );

    assertEquals(400, exception.getStatusCode().value());
    server.verify();
  }
}
