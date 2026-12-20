package com.portfolio.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.web.filter.ShallowEtagHeaderFilter;

@Configuration
@EnableAsync
public class WebConfig {

    /**
     * Adds an ETag (hash of the response body) to the portfolio API. When the browser sends
     * If-None-Match with the same ETag, it gets 304 Not Modified with an empty body.
     */
    @Bean
    public FilterRegistrationBean<ShallowEtagHeaderFilter> etagFilter() {
        FilterRegistrationBean<ShallowEtagHeaderFilter> registration = new FilterRegistrationBean<>(new ShallowEtagHeaderFilter());
        registration.addUrlPatterns("/api/portfolio", "/api/portfolio/*");
        registration.setName("portfolioEtagFilter");
        return registration;
    }

    @Bean
    public OpenAPI portfolioOpenApi() {
        return new OpenAPI().info(new Info()
                .title("Portfolio API")
                .version("1.0")
                .description("Backend for Sharada Prasad Yadav's portfolio: portfolio content and the contact form."));
    }
}
