package com.ecommerce.project.service;

import com.ecommerce.project.controller.ProductController;
import com.ecommerce.project.exceptions.MyGlobalExceptionHandler;
import com.ecommerce.project.model.Category;
import com.ecommerce.project.model.Product;
import com.ecommerce.project.model.User;
import com.ecommerce.project.payload.ProductDTO;
import com.ecommerce.project.repositories.CartRepository;
import com.ecommerce.project.repositories.CategoryRepository;
import com.ecommerce.project.repositories.ProductRepository;
import com.ecommerce.project.util.AuthUtil;
import org.junit.jupiter.api.Test;
import org.modelmapper.ModelMapper;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ProductPricingServiceTests {
    @Test
    void createAndUpdateIgnoreForgedSpecialPrice() {
        var service = new ProductServiceImpl();
        var products = mock(ProductRepository.class);
        var categories = mock(CategoryRepository.class);
        var carts = mock(CartRepository.class);
        var mapper = mock(ModelMapper.class);
        var auth = mock(AuthUtil.class);
        ReflectionTestUtils.setField(service, "productRepository", products);
        ReflectionTestUtils.setField(service, "categoryRepository", categories);
        ReflectionTestUtils.setField(service, "cartRepository", carts);
        ReflectionTestUtils.setField(service, "modelMapper", mapper);
        service.authUtil = auth;
        User seller = new User();
        seller.setUserId(7L);
        when(auth.loggedInUser()).thenReturn(seller);
        when(auth.loggedInUserId()).thenReturn(7L);
        when(categories.findById(1L)).thenReturn(Optional.of(new Category(1L, "Electronics", List.of())));
        when(products.save(any(Product.class))).thenAnswer(call -> call.getArgument(0));
        when(carts.findCartsByProductId(1L)).thenReturn(List.of());

        ProductDTO dto = new ProductDTO();
        dto.setProductName("Laptop");
        dto.setPrice(1000);
        dto.setDiscount(20);
        dto.setSpecialPrice(1); // Invalid client-controlled price.
        Product mapped = new Product();
        mapped.setProductName("Laptop");
        mapped.setPrice(1000);
        mapped.setDiscount(20);
        mapped.setSpecialPrice(1);
        when(mapper.map(dto, Product.class)).thenReturn(mapped);
        service.addProduct(1L, dto);
        assertEquals(800.0, mapped.getSpecialPrice(), 0.001);

        Product stored = new Product();
        stored.setUser(seller);
        when(products.findById(1L)).thenReturn(Optional.of(stored));
        mapped.setSpecialPrice(1);
        service.updateProduct(1L, dto);
        assertEquals(800.0, stored.getSpecialPrice(), 0.001);
    }

    @Test
    void malformedNumericBodyIsBadRequestNotAuthenticationError() throws Exception {
        var controller = new ProductController();
        var service = mock(ProductService.class);
        ReflectionTestUtils.setField(controller, "productService", service);
        var mvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new MyGlobalExceptionHandler()).build();
        mvc.perform(post("/api/seller/categories/1/product")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"productName\":\"Laptop\",\"price\":\"not-a-number\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid request data. Check required values and numeric fields."));
        verifyNoInteractions(service);
    }
}
