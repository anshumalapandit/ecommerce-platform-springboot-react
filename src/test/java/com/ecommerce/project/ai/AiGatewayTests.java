package com.ecommerce.project.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class AiGatewayTests {
    @Test
    void missingKeyDoesNotContactProvider() {
        var gateway = new AiGateway("", "qwen/qwen3.8-27b", 25);
        assertThrows(AiUnavailableException.class, () -> gateway.generateText("instructions", "input"));
    }

    @Test
    void extractsOnlyCompletedAnswerNotThoughts() throws Exception {
        var json = new ObjectMapper().readTree("""
            {"choices":[{"finish_reason":"stop","message":{
            "reasoning":"hidden reasoning","content":"useful draft"}}]}
            """);
        assertEquals("useful draft", AiGateway.extractText(json));
        assertThrows(AiUnavailableException.class, () -> AiGateway.extractText(new ObjectMapper().readTree("{}")));
        assertThrows(AiUnavailableException.class, () -> AiGateway.extractText(new ObjectMapper().readTree("""
            {"choices":[{"finish_reason":"length","message":{"content":"partial"}}]}
            """)));
    }

    @Test
    void requestBodyPreservesSystemInstructionsAndTextOnly() {
        var json = new ObjectMapper().valueToTree(
                AiGateway.requestBody("qwen/qwen3.8-27b", "instructions", "prompt", null));
        assertEquals("qwen/qwen3.8-27b", json.path("model").asText());
        assertEquals("none", json.path("reasoning_effort").asText());
        assertEquals(1024, json.path("max_completion_tokens").asInt());
        assertEquals("system", json.at("/messages/0/role").asText());
        assertEquals("instructions", json.at("/messages/0/content").asText());
        assertEquals("user", json.at("/messages/1/role").asText());
        assertEquals("prompt", json.at("/messages/1/content").asText());
        assertFalse(json.has("api_key"));
    }

    @Test
    void requestBodyIncludesOnlySuppliedImageAndPrompt() {
        var json = new ObjectMapper().valueToTree(
                AiGateway.requestBody("qwen/qwen3.8-27b", "instructions", "prompt",
                        new byte[]{1, 2, 3}));
        assertEquals("text", json.at("/messages/1/content/0/type").asText());
        assertEquals("prompt", json.at("/messages/1/content/0/text").asText());
        assertEquals("image_url", json.at("/messages/1/content/1/type").asText());
        assertEquals("data:image/jpeg;base64,AQID",
                json.at("/messages/1/content/1/image_url/url").asText());
    }

    @Test
    void guestCallsCountAgainstTheSharedDailyQuota() {
        var quota = new AiGateway.Quota(Clock.fixed(Instant.parse("2026-12-29T10:00:00Z"), ZoneOffset.UTC), 2);
        quota.acquireGuest();
        quota.acquire("customer");
        assertThrows(AiUnavailableException.class, quota::acquireGuest);
        assertThrows(AiUnavailableException.class, () -> quota.acquire("seller"));
    }

    @Test
    void quotasApplyAcrossAccountsAndPerMinute() {
        var quota = new AiGateway.Quota(Clock.fixed(Instant.parse("2026-12-29T10:00:00Z"), ZoneOffset.UTC), 5);
        for (int i = 0; i < 4; i++) quota.acquire("customer");
        assertThrows(AiUnavailableException.class, () -> quota.acquire("customer"));
        quota.acquire("seller");
        assertThrows(AiUnavailableException.class, () -> quota.acquire("different"));
    }
}
