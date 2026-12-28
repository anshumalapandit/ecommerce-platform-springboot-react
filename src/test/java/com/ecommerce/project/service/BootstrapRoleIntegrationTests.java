package com.ecommerce.project.service;

import com.ecommerce.project.model.AppRole;
import com.ecommerce.project.model.User;
import com.ecommerce.project.repositories.UserRepository;
import com.ecommerce.project.repositories.StoredProductImageRepository;
import com.ecommerce.project.controller.ProductImageController;
import org.springframework.mock.web.MockMultipartFile;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

// Uses an isolated, in-memory database. Never connects to local PostgreSQL or Neon.
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:bootstrapRoleTest;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "APP_BOOTSTRAP_ADMIN_PASSWORD=test-only-admin-password",
        "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "STRIPE_SECRET_KEY=sk_test_not_a_real_key"
})
class BootstrapRoleIntegrationTests {
    @Autowired
    UserRepository users;

    @Autowired
    PasswordEncoder passwordEncoder;
    @Autowired FileService fileService;
    @Autowired StoredProductImageRepository images;
    @Autowired ProductImageController imageController;

    @Test
    void freshDatabaseCreatesAdminWithManagedRoles() {
        User admin = users.findByUserName("admin").orElseThrow();
        assertEquals(1, admin.getRoles().size());
        assertTrue(admin.getRoles().stream().anyMatch(role -> role.getRoleName() == AppRole.ROLE_ADMIN));
        assertTrue(passwordEncoder.matches("test-only-admin-password", admin.getPassword()));
    }
    @Test
    void uploadedImageIsPersistedInDatabaseAndServedThroughExistingRoute() throws Exception {
        ByteArrayOutputStream input = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(12, 8, BufferedImage.TYPE_INT_RGB), "png", input);
        String name = fileService.uploadImage("unused-local-folder", new MockMultipartFile("image", "test.png", "image/png", input.toByteArray()));
        try {
            var stored = images.findById(name).orElseThrow();
            assertTrue(stored.getContent().length > 0);
            var response = imageController.image(name);
            assertEquals(200, response.getStatusCode().value());
            assertTrue(java.util.Arrays.equals(stored.getContent(), response.getBody()));
        } finally {
            fileService.deleteStoredImage(name);
        }
    }
}
