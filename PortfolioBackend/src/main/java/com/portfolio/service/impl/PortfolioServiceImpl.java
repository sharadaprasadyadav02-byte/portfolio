package com.portfolio.service.impl;

import com.portfolio.config.PortfolioDataSeeder;
import com.portfolio.exception.PortfolioNotReadyException;
import com.portfolio.model.Portfolio;
import com.portfolio.repository.PortfolioRepository;
import com.portfolio.service.PortfolioService;
import org.springframework.stereotype.Service;

@Service
public class PortfolioServiceImpl implements PortfolioService {

    private final PortfolioRepository portfolioRepository;

    public PortfolioServiceImpl(PortfolioRepository portfolioRepository) {
        this.portfolioRepository = portfolioRepository;
    }

    @Override
    public Portfolio getPortfolio() {
        Portfolio portfolio = portfolioRepository.findAll()
                .stream()
                .findFirst()
                .orElseThrow(PortfolioNotReadyException::new);

        if (portfolio.getContact() == null) {
            portfolio.setContact(PortfolioDataSeeder.defaultContact());
            return portfolioRepository.save(portfolio);
        }

        return portfolio;
    }
}
