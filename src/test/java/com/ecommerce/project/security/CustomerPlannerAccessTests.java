package com.ecommerce.project.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

class CustomerPlannerAccessTests {
    private UsernamePasswordAuthenticationToken user(String... roles) {
        return new UsernamePasswordAuthenticationToken("test", null,
                Arrays.stream(roles).map(SimpleGrantedAuthority::new).toList());
    }

    @Test
    void onlyAuthenticatedCustomersCanGeneratePlans() {
        assertTrue(CustomerPlannerAccess.isCustomer(user("ROLE_USER")));
        assertFalse(CustomerPlannerAccess.isCustomer(user("ROLE_SELLER")));
        assertFalse(CustomerPlannerAccess.isCustomer(user("ROLE_ADMIN")));
        assertFalse(CustomerPlannerAccess.isCustomer(user("ROLE_USER", "ROLE_SELLER")));
        assertFalse(CustomerPlannerAccess.isCustomer(user("ROLE_USER", "ROLE_ADMIN")));
        assertFalse(CustomerPlannerAccess.isCustomer(user("ROLE_ANONYMOUS")));
        assertFalse(CustomerPlannerAccess.isCustomer(null));
        assertFalse(CustomerPlannerAccess.isCustomer(new UsernamePasswordAuthenticationToken("test", null)));
    }
}
