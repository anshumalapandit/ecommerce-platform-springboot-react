package com.ecommerce.project.service;

import com.ecommerce.project.model.Order;
import com.ecommerce.project.model.OrderItem;
import com.ecommerce.project.model.Product;
import com.ecommerce.project.model.User;
import com.ecommerce.project.payload.OrderDTO;
import com.ecommerce.project.payload.OrderItemDTO;
import com.ecommerce.project.repositories.OrderRepository;
import com.ecommerce.project.util.AuthUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OrderAccessTests {
    private OrderServiceImpl service;
    private OrderRepository repository;
    private AuthUtil auth;
    private ModelMapper mapper;

    @BeforeEach
    void setup() {
        service = new OrderServiceImpl();
        service.orderRepository = repository = mock(OrderRepository.class);
        service.authUtil = auth = mock(AuthUtil.class);
        service.modelMapper = mapper = mock(ModelMapper.class);
    }

    @Test
    void customerHistoryQueriesOnlyAuthenticatedEmail() {
        when(auth.loggedInEmail()).thenReturn("customer@example.com");
        Order own = new Order();
        own.setOrderId(1L);
        own.setEmail("customer@example.com");
        OrderDTO dto = new OrderDTO();
        dto.setOrderId(1L);
        when(repository.findByEmail(eq("customer@example.com"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(own)));
        when(mapper.map(own, OrderDTO.class)).thenReturn(dto);

        var response = service.getMyOrders(0, 10, "orderId", "desc");
        assertEquals(1L, response.getContent().get(0).getOrderId().longValue());
        verify(repository).findByEmail(eq("customer@example.com"), any(Pageable.class));
        verify(repository, never()).findAll(any(Pageable.class));
    }

    @Test
    void sellerCannotUpdateOtherOrMixedSellerOrder() {
        when(auth.loggedInUserId()).thenReturn(5L);
        Order order = new Order();
        order.setOrderItems(List.of(item(5L, 20), item(7L, 30)));
        when(repository.findById(1L)).thenReturn(Optional.of(order));
        assertThrows(AccessDeniedException.class, () -> service.updateSellerOrder(1L, "Shipped"));
        verify(repository, never()).save(any(Order.class));
    }

    @Test
    void sellerListFiltersItemsAndPreventsMixedOrderStatusEdit() {
        when(auth.loggedInUserId()).thenReturn(5L);
        OrderItem own = item(5L, 20);
        OrderItem other = item(7L, 30);
        Order order = new Order();
        order.setOrderId(2L);
        order.setOrderItems(List.of(own, other));
        when(repository.findSellerOrders(eq(5L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(order)));
        when(mapper.map(own, OrderItemDTO.class)).thenReturn(new OrderItemDTO());
        var response = service.getAllSellerOrders(0, 10, "orderId", "asc");
        OrderDTO result = response.getContent().get(0);
        assertEquals(1, result.getOrderItems().size());
        assertEquals(40.0, result.getTotalAmount().doubleValue());
        assertFalse(result.getStatusEditable());
        verify(mapper, never()).map(other, OrderItemDTO.class);
    }

    private OrderItem item(long sellerId, double price) {
        User user = new User();
        user.setUserId(sellerId);
        Product product = new Product();
        product.setUser(user);
        OrderItem item = new OrderItem();
        item.setProduct(product);
        item.setQuantity(2);
        item.setOrderedProductPrice(price);
        return item;
    }
}
