package com.fabrica.alguem_conhece_backend.auth.dto;

public record LoginResponse(String token, String tipo, String role) {}