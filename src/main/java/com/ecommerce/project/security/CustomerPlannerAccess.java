package com.ecommerce.project.security;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import java.util.Set;
import java.util.stream.Collectors;

/** The shopping planner is a customer feature, even for legacy mixed-role accounts. */
final class CustomerPlannerAccess {
    private CustomerPlannerAccess() {}

    static boolean isCustomer(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) return false;
        Set<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority).collect(Collectors.toSet());
        return roles.contains("ROLE_USER") && !roles.contains("ROLE_ADMIN") && !roles.contains("ROLE_SELLER");
    }
}
