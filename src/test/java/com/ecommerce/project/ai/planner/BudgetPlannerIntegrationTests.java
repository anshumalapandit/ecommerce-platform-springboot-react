package com.ecommerce.project.ai.planner;

import com.ecommerce.project.ai.AiGateway;
import com.ecommerce.project.ai.AiUnavailableException;
import com.ecommerce.project.model.Category;
import com.ecommerce.project.model.Product;
import com.ecommerce.project.repositories.CategoryRepository;
import com.ecommerce.project.repositories.ProductRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:budgetPlannerTest;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "APP_BOOTSTRAP_ADMIN_PASSWORD=test-only-admin-password",
        "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "STRIPE_SECRET_KEY=sk_test_not_a_real_key"
})
@Transactional
class BudgetPlannerIntegrationTests {
    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired CategoryRepository categories;
    @Autowired EntityManager entityManager;
    @MockitoBean AiGateway ai;

    @Test
    void requestRequiresAuthenticationAndFiltersRealCatalogueStockAndBudget() throws Exception {
        Category category = new Category();
        category.setCategoryName("Test Makeup");
        categories.save(category);
        Product a = product("Planner lipstick", 25.00, 3, category);
        Product b = product("Planner mascara", 15.00, 4, category);
        product("Planner premium makeup", 120.00, 4, category);
        product("Planner sold out makeup", 1.00, 0, category);
        entityManager.flush();
        entityManager.clear();

        when(ai.generateText(anyString(), anyString())).thenThrow(new AiUnavailableException("No test key"));
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = "{\"needs\":\"makeup lipstick mascara\",\"budget\":50.00}";

        mvc.perform(post("/api/ai/budget-plan").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/ai/budget-plan").with(user("planner-user").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"needs\":\"test\",\"budget\":-1}"))
                .andExpect(status().isBadRequest());
        String output = mvc.perform(post("/api/ai/budget-plan").with(user("planner-user").roles("USER"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var plan = new ObjectMapper().readTree(output);
        assertEquals("catalog", plan.path("mode").asText());
        assertEquals(40.00, plan.path("total").asDouble());
        assertEquals(10.00, plan.path("remainingBudget").asDouble());
        assertEquals(2, plan.path("items").size());
        long first = plan.path("items").get(0).path("productId").asLong();
        long second = plan.path("items").get(1).path("productId").asLong();
        assertTrue(first == a.getProductId() || first == b.getProductId());
        assertTrue(second == a.getProductId() || second == b.getProductId());
        assertNotEquals(first, second);
    }

    @Test
    void sellerAdminAndMixedRolesCannotCallCustomerPlanner() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = "{\"needs\":\"makeup\",\"budget\":50.00}";
        mvc.perform(post("/api/ai/budget-plan").with(user("seller").roles("SELLER"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/ai/budget-plan").with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/ai/budget-plan").with(user("mixed").roles("USER", "SELLER"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/ai/budget-plan").with(user("mixed-admin").roles("USER", "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        verifyNoInteractions(ai);
    }

    private Product product(String name, double price, int quantity, Category category) {
        Product p = new Product();
        p.setProductName(name);
        p.setDescription("Example makeup product description");
        p.setImage("default.png");
        p.setPrice(price);
        p.setSpecialPrice(price);
        p.setQuantity(quantity);
        p.setCategory(category);
        return products.save(p);
    }
}
