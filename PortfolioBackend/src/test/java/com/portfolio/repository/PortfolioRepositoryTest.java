package com.portfolio.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.portfolio.config.PortfolioDataSeeder;
import com.portfolio.model.Portfolio;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.data.mongo.DataMongoTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Runs against a real MongoDB in Docker (Testcontainers). Skipped automatically when Docker
 * is not available, so `mvn test` still works on a laptop without Docker.
 */
@DataMongoTest
@Testcontainers(disabledWithoutDocker = true)
class PortfolioRepositoryTest {

    @Container
    @ServiceConnection
    static MongoDBContainer mongo = new MongoDBContainer("mongo:7.0");

    @Autowired
    private PortfolioRepository repository;

    @Test
    void savesAndReadsThePortfolioDocument() {
        Portfolio portfolio = new Portfolio();
        portfolio.setContentVersion(5);
        portfolio.setContact(PortfolioDataSeeder.defaultContact());

        repository.save(portfolio);

        assertThat(repository.findAll()).singleElement()
                .satisfies(p -> assertThat(p.getContact().getEmails()).hasSize(1));
    }
}
