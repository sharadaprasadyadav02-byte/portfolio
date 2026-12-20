package com.portfolio.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.portfolio.model.Address;
import com.portfolio.model.Contact;
import com.portfolio.model.ContactMethod;
import com.portfolio.model.Portfolio;
import com.portfolio.repository.PortfolioRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class PortfolioDataSeederTest {

    private final PortfolioRepository repository = mock(PortfolioRepository.class);
    private final PortfolioDataSeeder seeder = new PortfolioDataSeeder(repository);

    @Test
    void seedsAnEmptyDatabase() {
        when(repository.findAll()).thenReturn(List.of());

        seeder.run();

        ArgumentCaptor<Portfolio> saved = ArgumentCaptor.forClass(Portfolio.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getContentVersion()).isEqualTo(PortfolioDataSeeder.CONTENT_VERSION);
        assertThat(saved.getValue().getWorkExperiences()).isNotEmpty();
        assertThat(saved.getValue().getContact()).isNotNull();
    }

    @Test
    void upgradeRemovesPrivateContactDetails() {
        Contact old = new Contact();
        old.setMobileNumbers(List.of(new ContactMethod("Primary mobile", "7210205353"), new ContactMethod("Secondary mobile", "0000000000")));
        old.setAddresses(List.of(new Address("Permanent address", "Village, District")));
        Portfolio existing = new Portfolio();
        existing.setContentVersion(4);
        existing.setContact(old);
        when(repository.findAll()).thenReturn(List.of(existing));

        seeder.run();

        Contact contact = existing.getContact();
        assertThat(contact.getMobileNumbers()).extracting(ContactMethod::getValue).containsExactly("7210205354");
        assertThat(contact.getEmails()).hasSize(1);
        assertThat(contact.getAddresses()).extracting(Address::getValue).containsExactly("Gurugram, Haryana");
        assertThat(existing.getContentVersion()).isEqualTo(PortfolioDataSeeder.CONTENT_VERSION);
        verify(repository).save(existing);
    }

    @Test
    void currentVersionIsLeftAlone() {
        Portfolio current = new Portfolio();
        current.setContentVersion(PortfolioDataSeeder.CONTENT_VERSION);
        current.setContact(PortfolioDataSeeder.defaultContact());
        when(repository.findAll()).thenReturn(List.of(current));

        seeder.run();

        verify(repository, never()).save(any());
    }

    @Test
    void cognizioneIsSpelledCorrectly() {
        when(repository.findAll()).thenReturn(List.of());
        seeder.run();
        ArgumentCaptor<Portfolio> saved = ArgumentCaptor.forClass(Portfolio.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getWorkExperiences())
                .anySatisfy(w -> assertThat(w.getCompanyName()).startsWith("Cognizione"));
    }
}
