package com.portfolio.contact;

import com.portfolio.exception.TooManyRequestsException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Small in-memory fixed-window rate limiter: at most {@code maxRequests} per key per window.
 *
 * Good enough for one instance of a portfolio site. With several instances behind a load
 * balancer the limit would be per instance; then Redis (INCR + EXPIRE) is the usual next step.
 */
@Component
public class RateLimiter {

    private record Window(Instant start, int count) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final int maxRequests;
    private final Duration window;
    private final Clock clock;

    @Autowired
    public RateLimiter(@Value("${app.contact.max-per-window:5}") int maxRequests,
                       @Value("${app.contact.window:PT1H}") Duration window) {
        this(maxRequests, window, Clock.systemUTC());
    }

    RateLimiter(int maxRequests, Duration window, Clock clock) {
        this.maxRequests = maxRequests;
        this.window = window;
        this.clock = clock;
    }

    /** Counts one request for {@code key}, or throws {@link TooManyRequestsException} when over the limit. */
    public void acquire(String key) {
        Instant now = clock.instant();
        Window updated = windows.compute(key, (k, current) -> {
            if (current == null || !now.isBefore(current.start().plus(window))) {
                return new Window(now, 1);
            }
            return new Window(current.start(), current.count() + 1);
        });
        if (updated.count() > maxRequests) {
            throw new TooManyRequestsException(Duration.between(now, updated.start().plus(window)));
        }
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(e -> !now.isBefore(e.getValue().start().plus(window)));
        }
    }
}
