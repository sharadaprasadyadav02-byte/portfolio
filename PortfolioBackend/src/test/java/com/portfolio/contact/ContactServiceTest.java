package com.portfolio.contact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class ContactServiceTest {

    private final ContactMessageRepository repository = mock(ContactMessageRepository.class);
    private final ContactNotifier notifier = mock(ContactNotifier.class);
    private final ContactService service =
            new ContactService(repository, new RateLimiter(5, Duration.ofHours(1)), notifier);

    @Test
    void savesTrimmedMessageAndHashesTheIp() {
        when(repository.save(any(ContactMessage.class))).thenAnswer(inv -> inv.getArgument(0));

        service.submit(new ContactRequest("  Asha ", "asha@example.com", "Acme", " Hello, a Java role for you. ", null), "203.0.113.7");

        ArgumentCaptor<ContactMessage> saved = ArgumentCaptor.forClass(ContactMessage.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getName()).isEqualTo("Asha");
        assertThat(saved.getValue().getMessage()).isEqualTo("Hello, a Java role for you.");
        assertThat(saved.getValue().getSenderHash()).hasSize(64).doesNotContain("203.0.113.7");
        assertThat(saved.getValue().getCreatedAt()).isNotNull();
        verify(notifier).notifyNewMessage(saved.getValue());
    }

    @Test
    void ignoresBotsThatFillTheHoneypot() {
        service.submit(new ContactRequest("Bot", "bot@example.com", null, "Buy cheap things now!!!", "http://spam"), "198.51.100.1");

        verify(repository, never()).save(any());
        verify(notifier, never()).notifyNewMessage(any());
    }
}
