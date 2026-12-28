package com.ecommerce.project.service;

import com.ecommerce.project.model.AppRole;
import com.ecommerce.project.model.User;
import com.ecommerce.project.repositories.UserRepository;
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

    @Test
    void freshDatabaseCreatesAdminWithManagedRoles() {
        User admin = users.findByUserName("admin").orElseThrow();
        assertEquals(3, admin.getRoles().size());
        assertTrue(admin.getRoles().stream().anyMatch(role -> role.getRoleName() == AppRole.ROLE_ADMIN));
        assertTrue(passwordEncoder.matches("test-only-admin-password", admin.getPassword()));
    }
}
