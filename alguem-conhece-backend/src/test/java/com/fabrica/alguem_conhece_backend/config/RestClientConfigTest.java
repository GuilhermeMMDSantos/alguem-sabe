package com.fabrica.alguem_conhece_backend.config;

import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.web.client.RestClient;

class RestClientConfigTest {
  @Test
  void providesRestClientBuilderBean() {
    try (AnnotationConfigApplicationContext context =
        new AnnotationConfigApplicationContext(RestClientConfig.class)) {
      assertNotNull(context.getBean(RestClient.Builder.class));
    }
  }
}
