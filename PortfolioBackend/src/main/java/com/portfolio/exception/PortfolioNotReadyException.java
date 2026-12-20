package com.portfolio.exception;

/** Thrown when the portfolio document has not been seeded yet (for example on a fresh database). */
public class PortfolioNotReadyException extends RuntimeException {
    public PortfolioNotReadyException() {
        super("Portfolio data is not available yet");
    }
}
