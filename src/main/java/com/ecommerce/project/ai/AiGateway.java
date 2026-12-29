package com.ecommerce.project.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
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
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Shared, optional Groq integration. No key is required for existing shopping flows.
 * No customer/account identifiers are sent to the provider.
 */
@Service
public class AiGateway {
    private static final String API = "https://api.groq.com/openai/v1/chat/completions";
    private static final Logger log = LoggerFactory.getLogger(AiGateway.class);
    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper json = new ObjectMapper();
    private final String key;
    private final String model;
    private final Quota quota;

    public AiGateway(@Value("${GROQ_API_KEY:}") String key,
                     @Value("${GROQ_MODEL:qwen/qwen3.8-27b}") String model,
                     @Value("${AI_DAILY_LIMIT:25}") int dailyLimit) {
        this.key = key == null ? null : key.trim();
        this.model = model;
        this.quota = new Quota(Clock.systemUTC(), Math.max(1, Math.min(dailyLimit, 100)));
    }

    public String generateText(String instructions, String prompt) {
        return generate(instructions, prompt, null);
    }

    public String generate(String instructions, String prompt, byte[] jpeg) {
        return generateRequest(instructions, prompt, jpeg, false);
    }

    /** Guest preview uses text only; the controller enforces its separate trial limit. */
    public String generateGuestText(String instructions, String prompt) {
        return generateRequest(instructions, prompt, null, true);
    }

    private String generateRequest(String instructions, String prompt, byte[] jpeg, boolean guest) {
        if (key == null || key.isBlank())
            throw new AiUnavailableException("AI is temporarily unavailable. You can continue shopping or editing manually.");
        if (model == null || !model.matches("[A-Za-z0-9._/-]{1,100}"))
            throw new AiUnavailableException("AI model is not configured correctly.");
        if (instructions == null || prompt == null || instructions.length() > 8000 || prompt.length() > 35000
                || (jpeg != null && jpeg.length > 1_000_000))
            throw new AiUnavailableException("AI request is too large. Please shorten your request.");

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (guest) {
            if (auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken))
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Use your account's AI planner.");
            quota.acquireGuest();
        } else {
            if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken)
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in to use AI.");
            quota.acquire(auth.getName());
        }
        try {
            var body = requestBody(model, instructions, prompt, jpeg);
            HttpRequest request = HttpRequest.newBuilder(URI.create(API))
                    .timeout(Duration.ofSeconds(20))
                    .header("Authorization", "Bearer " + key)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            // Log only the numeric status, never credentials, prompts, or provider payloads.
            if (response.statusCode() < 200 || response.statusCode() >= 300)
                log.warn("AI provider returned HTTP {}", response.statusCode());
            if (response.statusCode() == 429)
                throw new AiUnavailableException("AI has reached its usage limit. Please try again later.");
            if (response.statusCode() < 200 || response.statusCode() >= 300)
                throw new AiUnavailableException("AI service is temporarily unavailable. Please try again later.");
            return extractText(json.readTree(response.body()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new AiUnavailableException("AI request interrupted. Please try again.");
        } catch (IOException | IllegalArgumentException e) {
            log.warn("AI provider request failed ({})", e.getClass().getSimpleName());
            throw new AiUnavailableException("AI service is temporarily unavailable. Please try again later.");
        }
    }

    static Map<String, Object> requestBody(String model, String instructions, String prompt, byte[] jpeg) {
        Object content = prompt;
        if (jpeg != null && jpeg.length > 0) {
            content = List.of(Map.of("type", "text", "text", prompt),
                    Map.of("type", "image_url", "image_url", Map.of("url",
                            "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(jpeg))));
        }
        Map<String, Object> body = new HashMap<>();
        body.put("model", model);
        body.put("messages", List.of(Map.of("role", "system", "content", instructions),
                Map.of("role", "user", "content", content)));
        body.put("temperature", 0.2);
        body.put("max_completion_tokens", 1024);
        // Qwen's instruct mode avoids hidden reasoning consuming the output budget.
        if (model.startsWith("qwen/")) body.put("reasoning_effort", "none");
        return body;
    }

    static String extractText(JsonNode root) {
        if (root == null) throw new AiUnavailableException("AI returned no usable response.");
        JsonNode choice = root.path("choices").path(0);
        if (choice.isMissingNode() || !"stop".equals(choice.path("finish_reason").asText()))
            throw new AiUnavailableException("AI could not finish its response. Please try again.");
        JsonNode message = choice.path("message");
        JsonNode content = message.path("content");
        if (!content.isTextual() || (message.hasNonNull("refusal")
                && !message.path("refusal").asText().isBlank()))
            throw new AiUnavailableException("AI returned no usable response.");
        String result = content.asText().trim();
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

        private void checkDailyLimit(Instant now) {
            LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
            if (!today.equals(day)) {
                day = today; used = 0; accounts.clear();
            }
            if (used >= dailyLimit)
                throw new AiUnavailableException("Today's AI usage limit has been reached. Try again tomorrow.");
        }

        synchronized void acquireGuest() {
            checkDailyLimit(clock.instant());
            used++;
        }

        synchronized void acquire(String account) {
            Instant now = clock.instant();
            checkDailyLimit(now);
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
