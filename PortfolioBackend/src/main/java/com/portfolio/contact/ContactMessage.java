package com.portfolio.contact;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/** A message sent through the website contact form. */
@Document("contact_messages")
public class ContactMessage {

    @Id
    private String id;
    private String name;
    private String email;
    private String company;
    private String message;
    /** SHA-256 of the sender IP: enough to spot abuse without storing the raw IP. */
    private String senderHash;
    @Indexed
    private Instant createdAt;
    private boolean emailSent;

    public ContactMessage() {
    }

    public ContactMessage(String name, String email, String company, String message, String senderHash, Instant createdAt) {
        this.name = name;
        this.email = email;
        this.company = company;
        this.message = message;
        this.senderHash = senderHash;
        this.createdAt = createdAt;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }
    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
    public String getSenderHash() { return senderHash; }
    public void setSenderHash(String senderHash) { this.senderHash = senderHash; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public boolean isEmailSent() { return emailSent; }
    public void setEmailSent(boolean emailSent) { this.emailSent = emailSent; }
}
