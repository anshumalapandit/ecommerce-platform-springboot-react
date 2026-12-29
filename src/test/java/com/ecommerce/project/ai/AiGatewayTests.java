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
        var gateway = new AiGateway("", "gemini-3.5-flash-lite", 25);
        assertThrows(AiUnavailableException.class, () -> gateway.generateText("instructions", "input"));
    }

    @Test
    void extractsOnlyCompletedAnswerNotThoughts() throws Exception {
        var json = new ObjectMapper().readTree("""
            {"candidates":[{"finishReason":"STOP","content":{"parts":[
            {"thought":true,"text":"hidden reasoning"},{"text":"useful draft"}]}}]}
            """);
        assertEquals("useful draft", AiGateway.extractText(json));
        assertThrows(AiUnavailableException.class, () -> AiGateway.extractText(new ObjectMapper().readTree("{}")));
        assertThrows(AiUnavailableException.class, () -> AiGateway.extractText(new ObjectMapper().readTree("""
            {"candidates":[{"finishReason":"MAX_TOKENS","content":{"parts":[{"text":"partial"}]}}]}
            """)));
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
