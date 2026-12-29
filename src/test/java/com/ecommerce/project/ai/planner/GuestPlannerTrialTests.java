package com.ecommerce.project.ai.planner;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class GuestPlannerTrialTests {
    @Test
    void signedCookieIsScopedHttpOnlyAndSurvivesRestart() {
        Instant now = Instant.parse("2026-12-29T12:00:00Z");
        var service = new GuestPlannerTrial("test-only-secret", true, Clock.fixed(now, ZoneOffset.UTC), 5);
        var cookie = service.usedCookie();
        assertTrue(cookie.isHttpOnly());
        assertTrue(cookie.isSecure());
        assertEquals("Lax", cookie.getSameSite());
        assertEquals("/api/public/ai/budget-preview", cookie.getPath());
        assertTrue(service.hasUsed(cookie.getValue()));
        assertFalse(service.hasUsed(cookie.getValue() + "x"));
        assertFalse(service.hasUsed("true"));
        assertFalse(service.hasUsed(null));
        var restart = new GuestPlannerTrial("test-only-secret", true, Clock.fixed(now.plusSeconds(120), ZoneOffset.UTC), 5);
        assertTrue(restart.hasUsed(cookie.getValue()));
        var expired = new GuestPlannerTrial("test-only-secret", true, Clock.fixed(now.plusSeconds(31L * 86400), ZoneOffset.UTC), 5);
        assertFalse(expired.hasUsed(cookie.getValue()));
    }

    @Test
    void limitsAllGuestAttemptsAndResetsAtUtcMidnight() {
        var current = new AtomicReference<>(Instant.parse("2026-12-29T23:59:59Z"));
        Clock clock = new Clock() {
            @Override public ZoneId getZone() { return ZoneOffset.UTC; }
            @Override public Clock withZone(ZoneId zone) { return this; }
            @Override public Instant instant() { return current.get(); }
        };
        var service = new GuestPlannerTrial("test-only-secret", false, clock, 5);
        for (int i = 0; i < 5; i++) assertTrue(service.reserve());
        assertFalse(service.reserve());
        current.set(Instant.parse("2026-12-30T00:00:00Z"));
        assertTrue(service.reserve());
    }
}
