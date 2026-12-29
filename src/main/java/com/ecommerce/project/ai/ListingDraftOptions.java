package com.ecommerce.project.ai;

import com.ecommerce.project.exceptions.APIException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Treat all model output as untrusted, and only expose bounded, distinct text drafts. */
final class ListingDraftOptions {
    private static final ObjectMapper JSON = new ObjectMapper()
            .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS);

    static List<String> parse(String response) {
        if (response == null || response.length() > 15_000) throw invalid();
        String text = response.strip();
        // Some providers wrap otherwise valid JSON in a code fence.
        if (text.length() >= 10 && text.startsWith("```json") && text.endsWith("```"))
            text = text.substring(7, text.length() - 3).strip();
        else if (text.length() >= 6 && text.startsWith("```") && text.endsWith("```"))
            text = text.substring(3, text.length() - 3).strip();

        JsonNode root;
        try {
            root = JSON.readTree(text);
        } catch (IOException e) {
            throw invalid();
        }
        if (root == null || !root.isObject() || !root.path("descriptions").isArray()) throw invalid();
        List<String> drafts = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (JsonNode node : root.path("descriptions")) {
            if (!node.isTextual()) continue;
            String draft = node.asText().strip().replaceAll("\\s+", " ");
            if (draft.length() < 6 || draft.length() > 255 || draft.contains("<") || draft.contains(">"))
                continue;
            if (seen.add(draft.toLowerCase(Locale.ROOT))) drafts.add(draft);
            if (drafts.size() == 3) break;
        }
        if (drafts.isEmpty()) throw invalid();
        return List.copyOf(drafts);
    }

    private static APIException invalid() {
        return new APIException("AI did not return suitable descriptions. Try again or write it manually.");
    }
}
