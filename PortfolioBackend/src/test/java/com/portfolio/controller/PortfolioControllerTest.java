package com.portfolio.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.portfolio.config.PortfolioDataSeeder;
import com.portfolio.config.WebConfig;
import com.portfolio.exception.PortfolioNotReadyException;
import com.portfolio.model.Portfolio;
import com.portfolio.model.Profile;
import com.portfolio.service.PortfolioService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@WebMvcTest(PortfolioController.class)
@Import(WebConfig.class)
class PortfolioControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockBean
    private PortfolioService portfolioService;

    private Portfolio samplePortfolio() {
        Profile profile = new Profile();
        profile.setName("Sharada Prasad Yadav");
        profile.setRole("Java Backend Developer");
        Portfolio portfolio = new Portfolio();
        portfolio.setProfile(profile);
        portfolio.setContact(PortfolioDataSeeder.defaultContact());
        return portfolio;
    }

    @Test
    void returnsPortfolioWithCacheHeaders() throws Exception {
        when(portfolioService.getPortfolio()).thenReturn(samplePortfolio());

        mvc.perform(get("/api/portfolio"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.profile.name").value("Sharada Prasad Yadav"))
                .andExpect(header().string("Cache-Control", containsString("max-age=300")))
                .andExpect(header().exists("ETag"));
    }

    @Test
    void returns304WhenEtagMatches() throws Exception {
        when(portfolioService.getPortfolio()).thenReturn(samplePortfolio());

        MvcResult first = mvc.perform(get("/api/portfolio")).andReturn();
        String etag = first.getResponse().getHeader("ETag");

        mvc.perform(get("/api/portfolio").header("If-None-Match", etag))
                .andExpect(status().isNotModified());
    }

    @Test
    void publicContactHasNoPrivateDetails() throws Exception {
        when(portfolioService.getPortfolio()).thenReturn(samplePortfolio());

        mvc.perform(get("/api/portfolio"))
                .andExpect(jsonPath("$.contact.mobileNumbers.length()").value(1))
                .andExpect(jsonPath("$.contact.emails.length()").value(1))
                .andExpect(jsonPath("$.contact.addresses.length()").value(1))
                .andExpect(jsonPath("$.contact.addresses[0].value").value("Gurugram, Haryana"));
    }

    @Test
    void returnsProblemDetailWhenDataIsMissing() throws Exception {
        when(portfolioService.getPortfolio()).thenThrow(new PortfolioNotReadyException());

        mvc.perform(get("/api/portfolio"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.title").value("Portfolio not ready"))
                .andExpect(jsonPath("$.status").value(503));
    }
}
