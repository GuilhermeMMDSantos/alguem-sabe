package com.fabrica.alguem_conhece_backend.auth;

public class NumeroExisteException extends RuntimeException{
    public NumeroExisteException(String message){
        super(message);
    }
}