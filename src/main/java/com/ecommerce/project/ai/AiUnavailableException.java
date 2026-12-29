package com.ecommerce.project.ai;

/** An expected AI provider problem, never exposing provider credentials or raw responses. */
public class AiUnavailableException extends RuntimeException {
    public AiUnavailableException(String message) { super(message); }
}
