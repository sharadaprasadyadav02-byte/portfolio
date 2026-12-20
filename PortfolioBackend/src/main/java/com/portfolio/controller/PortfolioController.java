package com.portfolio.controller;

import com.portfolio.model.Portfolio;
import com.portfolio.service.PortfolioService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/portfolio")
@Tag(name = "Portfolio", description = "Profile, skills, projects and experience shown on the website")
public class PortfolioController {

    /** Content changes only on deploy, so browsers may reuse it for a few minutes. */
    static final Duration BROWSER_CACHE = Duration.ofMinutes(5);

    private final PortfolioService portfolioService;

    public PortfolioController(PortfolioService portfolioService) {
        this.portfolioService = portfolioService;
    }

    @GetMapping
    @Operation(summary = "Get the full portfolio",
            description = "Cached for 5 minutes and sent with an ETag, so repeat visits get a small 304 response.")
    public ResponseEntity<Portfolio> getPortfolio() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(BROWSER_CACHE).cachePublic())
                .body(portfolioService.getPortfolio());
    }
}
