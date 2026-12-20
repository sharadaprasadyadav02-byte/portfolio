package com.portfolio.contact;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.portfolio.exception.TooManyRequestsException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class RateLimiterTest {

    /** A clock the test can move forward. */
    private static final class MutableClock extends Clock {
        private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-13T10:00:00Z"));
        void advance(Duration d) { now.updateAndGet(t -> t.plus(d)); }
        @Override public Instant instant() { return now.get(); }
        @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
    }

    @Test
    void allowsUpToTheLimitThenBlocks() {
        RateLimiter limiter = new RateLimiter(3, Duration.ofHours(1), new MutableClock());

        for (int i = 0; i < 3; i++) {
            limiter.acquire("sender-a");
        }
        assertThatThrownBy(() -> limiter.acquire("sender-a")).isInstanceOf(TooManyRequestsException.class);
    }

    @Test
    void limitsAreSeparatePerSender() {
        RateLimiter limiter = new RateLimiter(1, Duration.ofHours(1), new MutableClock());

        limiter.acquire("sender-a");
        assertThatCode(() -> limiter.acquire("sender-b")).doesNotThrowAnyException();
    }

    @Test
    void windowResetsAfterItExpires() {
        MutableClock clock = new MutableClock();
        RateLimiter limiter = new RateLimiter(1, Duration.ofHours(1), clock);

        limiter.acquire("sender-a");
        clock.advance(Duration.ofMinutes(61));
        assertThatCode(() -> limiter.acquire("sender-a")).doesNotThrowAnyException();
    }
}
