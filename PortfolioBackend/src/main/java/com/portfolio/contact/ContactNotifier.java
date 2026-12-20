package com.portfolio.contact;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Sends an email alert for a new contact message, in the background.
 * Email is optional: if SMTP is not configured, messages are still saved in MongoDB.
 */
@Component
public class ContactNotifier {

    private static final Logger log = LoggerFactory.getLogger(ContactNotifier.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final ContactMessageRepository repository;
    private final String notifyTo;
    private final String from;

    public ContactNotifier(ObjectProvider<JavaMailSender> mailSender,
                           ContactMessageRepository repository,
                           @Value("${app.contact.notify-to:}") String notifyTo,
                           @Value("${app.contact.from:}") String from) {
        this.mailSender = mailSender;
        this.repository = repository;
        this.notifyTo = notifyTo;
        this.from = from;
    }

    @Async
    public void notifyNewMessage(ContactMessage saved) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null || notifyTo.isBlank()) {
            log.info("New contact message {} saved (email alert not configured)", saved.getId());
            return;
        }
        try {
            SimpleMailMessage mail = new SimpleMailMessage();
            mail.setTo(notifyTo);
            if (!from.isBlank()) {
                mail.setFrom(from);
            }
            mail.setReplyTo(saved.getEmail());
            mail.setSubject("Portfolio message from " + saved.getName());
            mail.setText("""
                    Name:    %s
                    Email:   %s
                    Company: %s

                    %s
                    """.formatted(saved.getName(), saved.getEmail(),
                    saved.getCompany() == null || saved.getCompany().isBlank() ? "-" : saved.getCompany(),
                    saved.getMessage()));
            sender.send(mail);
            saved.setEmailSent(true);
            repository.save(saved);
        } catch (Exception ex) {
            // The message is already stored; a mail problem must not fail the request.
            log.warn("Could not send email alert for contact message {}: {}", saved.getId(), ex.getMessage());
        }
    }
}
