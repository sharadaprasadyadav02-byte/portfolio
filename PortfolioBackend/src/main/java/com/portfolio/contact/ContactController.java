package com.portfolio.contact;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/contact")
@Tag(name = "Contact", description = "Messages from the website contact form")
public class ContactController {

    private final ContactService contactService;

    public ContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(summary = "Send a message", description = "Validated, rate limited per sender (5 per hour by default) and stored.")
    public Map<String, String> send(@Valid @RequestBody ContactRequest request, HttpServletRequest http) {
        // With server.forward-headers-strategy=framework, getRemoteAddr() already returns the
        // real client IP from X-Forwarded-For when the app runs behind a proxy / load balancer.
        contactService.submit(request, http.getRemoteAddr());
        return Map.of("status", "received");
    }
}
