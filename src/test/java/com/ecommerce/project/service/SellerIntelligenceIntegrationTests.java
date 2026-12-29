package com.ecommerce.project.service;

import com.ecommerce.project.model.*;
import com.ecommerce.project.repositories.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:sellerIntelligenceTest;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "APP_BOOTSTRAP_ADMIN_PASSWORD=test-only-admin-password",
        "JWT_SECRET=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
        "STRIPE_SECRET_KEY=sk_test_not_a_real_key"
})
@Transactional
class SellerIntelligenceIntegrationTests {
    @Autowired WebApplicationContext context;
    @Autowired UserRepository users;
    @Autowired RoleRepository roles;
    @Autowired ProductRepository products;
    @Autowired OrderRepository orders;
    @Autowired OrderItemRepository items;
    @Autowired PaymentRepository payments;
    @Autowired EntityManager entityManager;

    @Test
    void sellerScopedPaidRevenueUsesHistoricalItemPricesAndCountsMixedOrdersOnce() throws Exception {
        User seller = seller("intelseller");
        User otherSeller = seller("intelseller2");
        User emptySeller = seller("intelempty");
        Product top = product("Own bestseller", seller, 2);
        Product second = product("Own second product", seller, 8);
        Product other = product("Other secret product", otherSeller, 0);
        LocalDate today = LocalDate.now();

        Order mixed = order("Accepted", "succeeded", today);
        item(mixed, top, 2, 12.50);
        item(mixed, second, 1, 5.00);
        item(mixed, other, 4, 100.00);
        Order recent = order("Delivered", "succeeded", today.minusDays(6));
        item(recent, top, 1, 10.00);
        item(order("Cancelled", "succeeded", today), top, 100, 100.00);
        item(order("Pending", "requires_payment_method", today), top, 100, 100.00);
        item(order("Accepted", null, today), top, 100, 100.00);
        item(order("Accepted", "succeeded", today.minusDays(7)), top, 100, 100.00);
        item(order("Accepted", "succeeded", today.plusDays(1)), top, 100, 100.00);
        item(order("Accepted", "succeeded", today), other, 10, 100.00);
        entityManager.flush();
        entityManager.clear();

        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        var body = mvc.perform(get("/api/seller/intelligence").param("days", "7").with(user(seller.getUserName()).roles("SELLER")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var json = new ObjectMapper().readTree(body);
        assertEquals("USD", json.path("currency").asText());
        assertEquals(today.minusDays(6).toString(), json.path("from").asText());
        assertEquals(today.toString(), json.path("through").asText());
        assertEquals(40.00, json.path("revenue").asDouble());
        assertEquals(2, json.path("orders").asInt());
        assertEquals(4, json.path("itemsSold").asInt());
        assertEquals(2, json.path("productCount").asInt());
        assertEquals(1, json.path("lowStockCount").asInt());

        var trend = json.path("revenueTrend");
        assertEquals(7, trend.size());
        assertEquals(today.minusDays(6).toString(), trend.get(0).path("date").asText());
        assertEquals(today.toString(), trend.get(6).path("date").asText());
        assertEquals(10.00, trend.get(0).path("revenue").asDouble());
        assertEquals(0.00, trend.get(1).path("revenue").asDouble());
        assertEquals(30.00, trend.get(6).path("revenue").asDouble());
        assertEquals(1, trend.get(6).path("orders").asInt());
        assertEquals(2, json.path("bestSellers").size());
        assertEquals(top.getProductId().longValue(), json.path("bestSellers").get(0).path("productId").asLong());
        assertEquals(3, json.path("bestSellers").get(0).path("units").asInt());
        assertEquals(35.00, json.path("bestSellers").get(0).path("revenue").asDouble());
        assertEquals(top.getProductId().longValue(), json.path("lowStockProducts").get(0).path("productId").asLong());
        assertFalse(body.contains("Other secret product"));
        assertFalse(body.contains("analytics-buyer@example.com"));

        String emptyBody = mvc.perform(get("/api/seller/intelligence").with(user(emptySeller.getUserName()).roles("SELLER")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var empty = new ObjectMapper().readTree(emptyBody);
        assertEquals(0, empty.path("revenue").asDouble());
        assertEquals(0, empty.path("orders").asInt());
        assertEquals(0, empty.path("bestSellers").size());
        assertEquals(30, empty.path("revenueTrend").size());
        mvc.perform(get("/api/seller/intelligence").param("days", "500").with(user(seller.getUserName()).roles("SELLER")))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/seller/intelligence").with(user("notallowed").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/seller/intelligence").with(user("admin").roles("ADMIN")))
                .andExpect(status().isForbidden());
    }

    private User seller(String name) {
        User seller = new User(name, name + "@example.com", "test-password");
        seller.setRoles(Set.of(roles.findByRoleName(AppRole.ROLE_SELLER).orElseThrow()));
        return users.save(seller);
    }

    private Product product(String name, User seller, int quantity) {
        Product p = new Product();
        p.setProductName(name);
        p.setDescription("Testing seller intelligence.");
        p.setUser(seller);
        p.setQuantity(quantity);
        p.setPrice(500.0);
        p.setSpecialPrice(500.0); // historical item prices must be used instead
        return products.save(p);
    }

    private Order order(String status, String paymentStatus, LocalDate date) {
        Order order = new Order();
        order.setEmail("analytics-buyer@example.com");
        order.setOrderDate(date);
        order.setOrderStatus(status);
        order.setTotalAmount(999.0); // never count the full multi-seller order
        if (paymentStatus != null) {
            Payment payment = payments.save(new Payment("online", "pi_test", paymentStatus, "test", "Stripe"));
            order.setPayment(payment);
        }
        return orders.save(order);
    }

    private void item(Order order, Product product, int quantity, double paidPrice) {
        OrderItem item = new OrderItem();
        item.setOrder(order);
        item.setProduct(product);
        item.setQuantity(quantity);
        item.setOrderedProductPrice(paidPrice);
        items.save(item);
    }
}
