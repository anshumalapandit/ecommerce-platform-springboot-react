package com.ecommerce.project.service;

import com.ecommerce.project.model.AppRole;
import com.ecommerce.project.model.Role;
import com.ecommerce.project.repositories.RoleRepository;
import com.ecommerce.project.repositories.UserRepository;
import com.ecommerce.project.security.request.SignupRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthServiceRoleTests {
    private AuthServiceImpl service;
    private UserRepository users;
    private RoleRepository roles;

    @BeforeEach
    void setUp() {
        service = new AuthServiceImpl();
        users = mock(UserRepository.class);
        roles = mock(RoleRepository.class);
        service.userRepository = users;
        service.roleRepository = roles;
        service.encoder = mock(PasswordEncoder.class);
        when(service.encoder.encode(any())).thenReturn("hashed-value");
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
    }

    private SignupRequest request(String username, Set<String> requestedRoles) {
        SignupRequest request = new SignupRequest();
        request.setUsername(username);
        request.setEmail("example@example.com");
        request.setPassword("test-password-only");
        request.setRole(requestedRoles);
        return request;
    }

    @Test
    void anonymousSignupCannotCreateElevatedAccounts() {
        assertEquals(HttpStatus.FORBIDDEN, service.register(request("newadmin", Set.of("admin"))).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, service.register(request("newseller", Set.of("seller"))).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, service.register(request("admin", null)).getStatusCode());
        verifyNoInteractions(users, roles);
    }

    @Test
    void customerSignupStillWorks() {
        when(roles.findByRoleName(AppRole.ROLE_USER)).thenReturn(Optional.of(new Role(AppRole.ROLE_USER)));
        assertEquals(HttpStatus.OK, service.register(request("customer", null)).getStatusCode());
        verify(users).save(argThat(user -> user.getRoles().stream().anyMatch(role -> role.getRoleName() == AppRole.ROLE_USER)));
    }

    @Test
    void onlyAuthenticatedAdministratorCanCreateSeller() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "customer", null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        assertEquals(HttpStatus.FORBIDDEN, service.register(request("sellernew", Set.of("seller"))).getStatusCode());
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                "administrator", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))));
        when(roles.findByRoleName(AppRole.ROLE_SELLER)).thenReturn(Optional.of(new Role(AppRole.ROLE_SELLER)));
        assertEquals(HttpStatus.OK, service.register(request("sellernew", Set.of("seller"))).getStatusCode());
        verify(users).save(argThat(user -> user.getRoles().stream().anyMatch(role -> role.getRoleName() == AppRole.ROLE_SELLER)));
    }
}
