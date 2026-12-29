package com.ecommerce.project.service;

import com.ecommerce.project.model.*;
import com.ecommerce.project.repositories.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
@Transactional
class OrderAuthorizationIntegrationTests {
    @Autowired WebApplicationContext context;
    @Autowired UserRepository users;
    @Autowired ProductRepository products;
    @Autowired OrderRepository orders;
    @Autowired OrderItemRepository items;
    @Autowired EntityManager entityManager;

    @Test
    void customersAndSellersSeeOnlyAuthorizedOrdersAndCustomersCannotEdit() throws Exception {
        User buyer = users.save(new User("testbuyer", "buyer@example.com", "test-only-password"));
        User otherBuyer = users.save(new User("otherbuyer", "other@example.com", "test-only-password"));
        User seller = users.save(new User("firstseller", "seller1@example.net", "test-only-password"));
        User otherSeller = users.save(new User("secondseller", "seller2@example.net", "test-only-password"));
        Product ownProduct = product("Seller One Product", seller, 10);
        Product otherProduct = product("Seller Two Product", otherSeller, 20);
        Order mixed = order(buyer.getEmail(), 30);
        item(mixed, ownProduct, 10);
        item(mixed, otherProduct, 20);
        Order unrelated = order(otherBuyer.getEmail(), 20);
        item(unrelated, otherProduct, 20);
        entityManager.flush();
        entityManager.clear();

        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        ObjectMapper json = new ObjectMapper();
        var customerBody = mvc.perform(get("/api/users/orders").with(user("testbuyer").roles("USER")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var customerOrders = json.readTree(customerBody).path("content");
        assertEquals(1, customerOrders.size());
        assertEquals(mixed.getOrderId().longValue(), customerOrders.get(0).path("orderId").asLong());

        mvc.perform(get("/api/admin/orders").with(user("testbuyer").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/auth/sellers").with(user("testbuyer").roles("USER")))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/seller/orders/" + mixed.getOrderId() + "/status")
                .with(user("testbuyer").roles("USER"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"Shipped\"}"))
                .andExpect(status().isForbidden());

        var sellerBody = mvc.perform(get("/api/seller/orders").with(user("firstseller").roles("SELLER")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var sellerOrders = json.readTree(sellerBody).path("content");
        assertEquals(1, sellerOrders.size());
        assertEquals(mixed.getOrderId().longValue(), sellerOrders.get(0).path("orderId").asLong());
        assertEquals(10.0, sellerOrders.get(0).path("totalAmount").asDouble());
        assertEquals(1, sellerOrders.get(0).path("orderItems").size());
        assertFalse(sellerOrders.get(0).path("statusEditable").asBoolean());
    }

    @Test
    void personalShoppingEndpointsRequireCustomerRoleWhileAdminCartManagementRemainsProtected() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String[][] routes = {
                {"GET", "/api/carts/users/cart"},
                {"POST", "/api/cart/create"},
                {"POST", "/api/carts/products/1/quantity/1"},
                {"PUT", "/api/cart/products/1/quantity/add"},
                {"DELETE", "/api/carts/1/product/1"},
                {"POST", "/api/order/stripe-client-secret"},
                {"POST", "/api/order/users/payments/online"},
                {"GET", "/api/users/orders"},
                {"GET", "/api/users/addresses"},
                {"GET", "/api/addresses"},
                {"GET", "/api/addresses/1"},
                {"POST", "/api/addresses"},
                {"PUT", "/api/addresses/1"},
                {"DELETE", "/api/addresses/1"}
        };
        for (String[] roles : new String[][]{{"SELLER"}, {"ADMIN"}, {"USER", "SELLER"}, {"USER", "ADMIN"}}) {
            for (String[] route : routes) {
                mvc.perform(request(HttpMethod.valueOf(route[0]), route[1])
                                .with(user("management").roles(roles))
                                .contentType(MediaType.APPLICATION_JSON).content("{}"))
                        .andExpect(status().isForbidden());
            }
        }
        mvc.perform(get("/api/carts/users/cart")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/carts").with(user("buyer").roles("USER"))).andExpect(status().isForbidden());

        User customer = users.save(new User("customerflow", "customerflow@example.com", "test-only-password"));
        entityManager.flush();
        mvc.perform(get("/api/carts/users/cart").with(user("customerflow").roles("USER")))
                .andExpect(status().isOk());
        mvc.perform(get("/api/users/addresses").with(user("customerflow").roles("USER")))
                .andExpect(status().isOk());
        Cart cart = new Cart();
        cart.setUser(customer);
        entityManager.persist(cart);
        entityManager.flush();
        mvc.perform(get("/api/carts").with(user("admin").roles("ADMIN")))
                .andExpect(status().isFound());
    }

    private Product product(String name, User owner, double price) {
        Product product = new Product();
        product.setProductName(name);
        product.setDescription("Test product description");
        product.setUser(owner);
        product.setImage("default.png");
        product.setQuantity(10);
        product.setPrice(price);
        product.setSpecialPrice(price);
        return products.save(product);
    }

    private Order order(String email, double amount) {
        Order order = new Order();
        order.setEmail(email);
        order.setTotalAmount(amount);
        order.setOrderStatus("Accepted");
        order.setOrderDate(LocalDate.now());
        return orders.save(order);
    }

    private void item(Order order, Product product, double amount) {
        OrderItem item = new OrderItem();
        item.setOrder(order);
        item.setProduct(product);
        item.setQuantity(1);
        item.setOrderedProductPrice(amount);
        items.save(item);
    }
}
