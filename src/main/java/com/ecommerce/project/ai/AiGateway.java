package com.ecommerce.project.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Shared, optional Gemini integration. No key is required for existing shopping flows.
 * No customer/account identifiers are sent to the provider.
 */
@Service
public class AiGateway {
    private static final String API = "https://generativelanguage.googleapis.com/v1beta/models/";
    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper json = new ObjectMapper();
    private final String key;
    private final String model;
    private final Quota quota;

    public AiGateway(@Value("${GEMINI_API_KEY:}") String key,
                     @Value("${GEMINI_MODEL:gemini-3.5-flash-lite}") String model,
                     @Value("${AI_DAILY_LIMIT:25}") int dailyLimit) {
        this.key = key;
        this.model = model;
        this.quota = new Quota(Clock.systemUTC(), Math.max(1, Math.min(dailyLimit, 100)));
    }

    public String generateText(String instructions, String prompt) {
        return generate(instructions, prompt, null);
    }

    public String generate(String instructions, String prompt, byte[] jpeg) {
        if (key == null || key.isBlank())
            throw new AiUnavailableException("AI is temporarily unavailable. You can continue shopping or editing manually.");
        if (model == null || !model.matches("[A-Za-z0-9._-]{1,100}"))
            throw new AiUnavailableException("AI model is not configured correctly.");
        if (instructions == null || prompt == null || instructions.length() > 8000 || prompt.length() > 35000
                || (jpeg != null && jpeg.length > 1_000_000))
            throw new AiUnavailableException("AI request is too large. Please shorten your request.");

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getName()))
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to use AI.");
        quota.acquire(auth.getName());
        try {
            List<Map<String, ?>> parts = new ArrayList<>();
            parts.add(Map.of("text", prompt));
            if (jpeg != null && jpeg.length > 0)
                parts.add(Map.of("inlineData", Map.of("mimeType", "image/jpeg",
                        "data", Base64.getEncoder().encodeToString(jpeg))));
            var body = Map.of("systemInstruction", Map.of("parts", List.of(Map.of("text", instructions))),
                    "contents", List.of(Map.of("role", "user", "parts", parts)),
                    "generationConfig", Map.of("maxOutputTokens", 1024, "temperature", 0.2));
            HttpRequest request = HttpRequest.newBuilder(URI.create(API + model + ":generateContent"))
                    .timeout(Duration.ofSeconds(20))
                    .header("x-goog-api-key", key)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 429)
                throw new AiUnavailableException("AI has reached its usage limit. Please try again later.");
            if (response.statusCode() < 200 || response.statusCode() >= 300)
                throw new AiUnavailableException("AI service is temporarily unavailable. Please try again later.");
            return extractText(json.readTree(response.body()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AiUnavailableException("AI request interrupted. Please try again.");
        } catch (IOException | IllegalArgumentException e) {
            throw new AiUnavailableException("AI service is temporarily unavailable. Please try again later.");
        }
    }

    static String extractText(JsonNode root) {
        if (root == null) throw new AiUnavailableException("AI returned no usable response.");
        JsonNode candidate = root.path("candidates").path(0);
        if (candidate.isMissingNode() || !"STOP".equals(candidate.path("finishReason").asText()))
            throw new AiUnavailableException("AI could not finish its response. Please try again.");
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.path("content").path("parts")) {
            if (!part.path("thought").asBoolean(false) && part.path("text").isTextual())
                text.append(part.path("text").asText());
        }
        String result = text.toString().trim();
        if (result.isEmpty() || result.length() > 15000)
            throw new AiUnavailableException("AI returned no usable response.");
        return result;
    }

    /** Small demo quota: one UTC-day cap and a per-account minute cap; in memory only. */
    static final class Quota {
        private final Clock clock;
        private final int dailyLimit;
        private LocalDate day;
        private int used;
        private final Map<String, Window> accounts = new HashMap<>();

        Quota(Clock clock, int dailyLimit) { this.clock = clock; this.dailyLimit = dailyLimit; }

        synchronized void acquire(String account) {
            Instant now = clock.instant();
            LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
            if (!today.equals(day)) {
                day = today; used = 0; accounts.clear();
            }
            if (used >= dailyLimit)
                throw new AiUnavailableException("Today's AI usage limit has been reached. Try again tomorrow.");
            Window own = accounts.get(account);
            if (own == null || !now.isBefore(own.start().plusSeconds(60))) own = new Window(now, 0);
            if (own.count() >= 4)
                throw new AiUnavailableException("Too many AI requests. Please wait a minute.");
            accounts.put(account, new Window(own.start(), own.count() + 1));
            used++;
        }
        private record Window(Instant start, int count) {}
    }
}
