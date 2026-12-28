package com.ecommerce.project.service;

import com.ecommerce.project.model.Product;
import com.ecommerce.project.model.User;
import com.ecommerce.project.payload.ProductDTO;
import com.ecommerce.project.repositories.ProductRepository;
import com.ecommerce.project.util.AuthUtil;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class ProductOwnershipTests {
    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void sellerCannotModifyAnotherSellersProduct() throws Exception {
        ProductServiceImpl service = new ProductServiceImpl();
        ProductRepository products = mock(ProductRepository.class);
        AuthUtil auth = mock(AuthUtil.class);
        ReflectionTestUtils.setField(service, "productRepository", products);
        service.authUtil = auth;
        when(auth.loggedInUserId()).thenReturn(5L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("seller", null, List.of(new SimpleGrantedAuthority("ROLE_SELLER"))));
        User owner = new User();
        owner.setUserId(9L);
        Product product = new Product();
        product.setUser(owner);
        when(products.findById(1L)).thenReturn(Optional.of(product));

        assertThrows(AccessDeniedException.class, () -> service.updateProduct(1L, new ProductDTO()));
        assertThrows(AccessDeniedException.class, () -> service.deleteProduct(1L));
        assertThrows(AccessDeniedException.class, () -> service.updateProductImage(1L, mock(MultipartFile.class)));
        verify(products, never()).save(any(Product.class));
        verify(products, never()).delete(any(Product.class));
    }
}
