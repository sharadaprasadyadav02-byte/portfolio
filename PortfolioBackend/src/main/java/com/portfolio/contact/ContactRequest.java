package com.portfolio.contact;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body of POST /api/contact.
 *
 * @param website honeypot field: hidden in the UI, so real people leave it empty; simple bots fill it.
 */
public record ContactRequest(
        @NotBlank(message = "Please enter your name")
        @Size(max = 80, message = "Name can be at most 80 characters")
        String name,

        @NotBlank(message = "Please enter your email")
        @Email(message = "Please enter a valid email")
        @Size(max = 120, message = "Email can be at most 120 characters")
        String email,

        @Size(max = 120, message = "Company can be at most 120 characters")
        String company,

        @NotBlank(message = "Please write a message")
        @Size(min = 10, max = 2000, message = "Message should be between 10 and 2000 characters")
        String message,

        String website
) {
    boolean looksLikeBot() {
        return website != null && !website.isBlank();
    }
}
