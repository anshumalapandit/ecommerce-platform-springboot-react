package com.ecommerce.project.ai;

import com.ecommerce.project.exceptions.APIException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ListingDraftOptionsTests {
    @Test
    void extractsThreeDistinctDraftsAndNormalizesWhitespace() {
        assertEquals(List.of("Meet your new everyday companion.", "A new look for your workspace.", "Style your study space your way."),
                ListingDraftOptions.parse("""
                    {"descriptions":["Meet your new everyday companion."," A new look for your workspace. ","Style your study space your way.","A fourth option is ignored."]}
                    """));
    }

    @Test
    void skipsMalformedDuplicateAndOverlongOptions() {
        String value = "{\"descriptions\":[null,\"A useful product description.\",\"a useful product description.\",\""
                + "x".repeat(256) + "\",\"<script>bad</script>\",\"Another distinct draft.\"]}";
        assertEquals(List.of("A useful product description.", "Another distinct draft."), ListingDraftOptions.parse(value));
    }

    @Test
    void safelyHandlesFencesAndRejectsUnusableOutput() {
        assertEquals(List.of("A suitable description."),
                ListingDraftOptions.parse("```json\n{\"descriptions\":[\"A suitable description.\"]}\n```"));
        assertThrows(APIException.class, () -> ListingDraftOptions.parse("not JSON"));
        assertThrows(APIException.class, () -> ListingDraftOptions.parse("```"));
        assertThrows(APIException.class, () -> ListingDraftOptions.parse("{\"descriptions\":[\"short\",null]}"));
        assertThrows(APIException.class, () -> ListingDraftOptions.parse("{\"descriptions\":[\"A suitable description.\"]} {}"));
    }
}
