package com.ecommerce.project.ai.planner;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;

/**
 * One preview for 30 days in a browser carrying the server-signed HttpOnly cookie.
 * A guest can clear cookies; therefore also cap all guest attempts per UTC day
 * in this running process. The existing shared AI quota and provider quota still apply.
 */
@Component
public class GuestPlannerTrial {
    public static final String COOKIE_NAME = "guest_planner_trial";
    private static final Duration COOKIE_LIFETIME = Duration.ofDays(30);
    private final byte[] secret;
    private final boolean secure;
    private final Clock clock;
    private final int dailyLimit;
    private LocalDate day;
    private int used;

    @Autowired
    public GuestPlannerTrial(@Value("${spring.app.jwtSecret}") String secret,
                             @Value("${frontend.url:http://localhost:5173}") String frontendUrl,
                             @Value("${AI_GUEST_DAILY_LIMIT:5}") int guestLimit,
                             @Value("${AI_DAILY_LIMIT:25}") int totalLimit) {
        this(secret, frontendUrl.startsWith("https://"), Clock.systemUTC(),
                Math.max(0, Math.min(Math.min(guestLimit, 5), Math.max(1, Math.min(totalLimit, 100)) / 5)));
    }

    GuestPlannerTrial(String secret, boolean secure, Clock clock, int dailyLimit) {
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.secure = secure;
        this.clock = clock;
        this.dailyLimit = dailyLimit;
    }

    public synchronized boolean reserve() {
        LocalDate today = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
        if (!today.equals(day)) { day = today; used = 0; }
        if (used >= dailyLimit) return false;
        used++;
        return true;
    }

    public boolean hasUsed(String value) {
        if (value == null || value.length() > 120) return false;
        String[] parts = value.split("\\.", -1);
        if (parts.length != 2 || !parts[0].matches("[0-9]{1,12}")) return false;
        try {
            long expiry = Long.parseLong(parts[0]);
            if (expiry <= clock.instant().getEpochSecond()) return false;
            return MessageDigest.isEqual(sign(parts[0]).getBytes(StandardCharsets.US_ASCII),
                    parts[1].getBytes(StandardCharsets.US_ASCII));
        } catch (NumberFormatException e) {
            return false;
        }
    }

    public ResponseCookie usedCookie() {
        String expiry = Long.toString(clock.instant().plus(COOKIE_LIFETIME).getEpochSecond());
        return ResponseCookie.from(COOKIE_NAME, expiry + "." + sign(expiry))
                .path("/api/public/ai/budget-preview")
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .maxAge(COOKIE_LIFETIME)
                .build();
    }

    private String sign(String expiry) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(
                    mac.doFinal(("guest-planner-preview-v1:" + expiry).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Guest preview signing unavailable", e);
        }
    }
}
