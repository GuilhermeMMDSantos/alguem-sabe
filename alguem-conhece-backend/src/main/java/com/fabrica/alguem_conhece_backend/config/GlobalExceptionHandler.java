package com.fabrica.alguem_conhece_backend.config;

import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import com.fabrica.alguem_conhece_backend.auth.NumeroExisteException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import java.util.Map;

@RestControllerAdvice

public class GlobalExceptionHandler{
    @ExceptionHandler(NumeroExisteException.class)
    public ResponseEntity<Map<String, String>> numeroExistenteExceptionHandler(NumeroExisteException except){
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("erro", except.getMessage()));
    }
}