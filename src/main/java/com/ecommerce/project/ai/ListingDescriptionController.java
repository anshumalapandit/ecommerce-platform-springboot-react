package com.ecommerce.project.ai;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
public class ListingDescriptionController {
    private final ListingDescriptionService service;

    public ListingDescriptionController(ListingDescriptionService service) {
        this.service = service;
    }

    // Both routes use the existing role restrictions in WebSecurityConfig.
    @PostMapping(value = {"/api/seller/ai/description", "/api/admin/ai/description"},
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, String>> generate(
            @RequestParam String productName,
            @RequestParam Long categoryId,
            @RequestParam(required = false) String notes,
            @RequestParam(required = false) MultipartFile image) {
        try {
            return ResponseEntity.ok(Map.of("description", service.generate(productName, categoryId, notes, image)));
        } catch (AiUnavailableException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("message", e.getMessage() + " Your product details are unchanged; you can write the description manually."));
        }
    }
}
