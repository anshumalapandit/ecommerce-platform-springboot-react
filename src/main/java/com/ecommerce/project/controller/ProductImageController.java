package com.ecommerce.project.controller;

import com.ecommerce.project.repositories.StoredProductImageRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

@RestController
public class ProductImageController {
    private final StoredProductImageRepository images;
    private final Path legacyPath;

    public ProductImageController(StoredProductImageRepository images, @Value("${project.image}") String legacyPath) {
        this.images = images;
        this.legacyPath = Path.of(legacyPath).toAbsolutePath().normalize();
    }

    @GetMapping("/images/{fileName}")
    public ResponseEntity<byte[]> image(@PathVariable String fileName) throws IOException {
        if (!fileName.matches("(?i)[a-z0-9_-]+\\.(jpg|jpeg|png)")) return ResponseEntity.notFound().build();
        byte[] content = images.findById(fileName).map(image -> image.getContent()).orElse(null);
        if (content == null) {
            // Bundled demo files from the old implementation remain available.
            Path file = legacyPath.resolve(fileName).normalize();
            if (!file.startsWith(legacyPath) || !Files.isRegularFile(file)) return ResponseEntity.notFound().build();
            content = Files.readAllBytes(file);
        }
        MediaType mediaType = fileName.toLowerCase().endsWith(".png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(mediaType)
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic())
                .body(content);
    }
}
