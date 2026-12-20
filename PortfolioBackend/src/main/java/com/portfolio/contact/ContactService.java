package com.portfolio.contact;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.util.HexFormat;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class ContactService {

    private static final Logger log = LoggerFactory.getLogger(ContactService.class);

    private final ContactMessageRepository repository;
    private final RateLimiter rateLimiter;
    private final ContactNotifier notifier;
    private final Clock clock;

    public ContactService(ContactMessageRepository repository, RateLimiter rateLimiter, ContactNotifier notifier) {
        this.repository = repository;
        this.rateLimiter = rateLimiter;
        this.notifier = notifier;
        this.clock = Clock.systemUTC();
    }

    /**
     * Stores a contact message and triggers the email alert.
     * Bot submissions (honeypot filled) are accepted silently but not stored, so bots learn nothing.
     */
    public void submit(ContactRequest request, String clientIp) {
        String senderHash = sha256(clientIp);
        rateLimiter.acquire(senderHash);

        if (request.looksLikeBot()) {
            log.info("Ignored a contact form submission that filled the honeypot field");
            return;
        }

        ContactMessage saved = repository.save(new ContactMessage(
                request.name().strip(),
                request.email().strip(),
                request.company() == null ? null : request.company().strip(),
                request.message().strip(),
                senderHash,
                Instant.now(clock)));
        notifier.notifyNewMessage(saved);
    }

    static String sha256(String value) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(String.valueOf(value).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
