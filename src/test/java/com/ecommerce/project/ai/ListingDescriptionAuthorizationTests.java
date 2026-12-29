package com.ecommerce.project.ai;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:listingAuthorizationTest;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "STRIPE_SECRET_KEY=sk_test_not_a_real_key"
})
class ListingDescriptionAuthorizationTests {
    @Autowired WebApplicationContext context;
    @MockitoBean ListingDescriptionService service;

    private MockMultipartHttpServletRequestBuilder request(String path) {
        MockMultipartHttpServletRequestBuilder builder = multipart(path);
        builder.param("productName", "Lipstick").param("categoryId", "1");
        return builder;
    }

    @Test
    void onlyManagementRolesCanGenerateDescriptions() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String sellerPath = "/api/seller/ai/description";
        String adminPath = "/api/admin/ai/description";
        mvc.perform(request(sellerPath)).andExpect(status().isUnauthorized());
        mvc.perform(request(sellerPath).with(user("buyer").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(request(adminPath).with(user("seller").roles("SELLER")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(service);

        when(service.generate("Lipstick", 1L, null, null)).thenReturn(java.util.List.of("A product description."));
        mvc.perform(request(sellerPath).with(user("seller").roles("SELLER")))
                .andExpect(status().isOk());
        mvc.perform(request(adminPath).with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk());
        verify(service, times(2)).generate("Lipstick", 1L, null, null);
    }
}
