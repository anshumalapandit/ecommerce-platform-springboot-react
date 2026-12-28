package com.ecommerce.project.service;

import com.ecommerce.project.exceptions.APIException;
import com.ecommerce.project.model.*;
import com.ecommerce.project.payload.OrderDTO;
import com.ecommerce.project.repositories.*;
import com.stripe.model.PaymentIntent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.modelmapper.ModelMapper;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PaymentVerificationTests {
    OrderServiceImpl service;
    Cart cart;
    User user;
    Address address;

    @BeforeEach
    void setup() {
        service = new OrderServiceImpl();
        service.cartRepository = mock(CartRepository.class);
        service.addressRepository = mock(AddressRepository.class);
        service.paymentRepository = mock(PaymentRepository.class);
        service.orderRepository = mock(OrderRepository.class);
        service.stripeService = mock(StripeService.class);
        service.modelMapper = mock(ModelMapper.class);
        user = new User();
        user.setUserId(10L);
        user.setEmail("buyer@example.com");
        address = new Address();
        address.setAddressId(8L);
        address.setUser(user);
        Product product = new Product();
        product.setQuantity(10);
        CartItem item = new CartItem();
        item.setQuantity(1);
        item.setProduct(product);
        cart = new Cart();
        cart.setCartId(2L);
        cart.setUser(user);
        cart.setTotalPrice(600.0);
        cart.setCartItems(List.of(item));
        when(service.cartRepository.findCartByEmailForUpdate(user.getEmail())).thenReturn(cart);
        when(service.addressRepository.findById(8L)).thenReturn(Optional.of(address));
        when(service.paymentRepository.findFirstByPgPaymentIdOrderByPaymentIdAsc("pi_test")).thenReturn(Optional.empty());
    }

    @Test
    void doesNotTrustClientReportedSuccess() throws Exception {
        PaymentIntent payment = mock(PaymentIntent.class);
        when(payment.getStatus()).thenReturn("requires_payment_method");
        when(service.stripeService.retrievePaymentIntent("pi_test")).thenReturn(payment);
        assertThrows(APIException.class, () -> service.placeOrder(user.getEmail(), 8L, "online", "Stripe", "pi_test", "succeeded", "ok"));
        verify(service.orderRepository, never()).save(any(Order.class));
    }

    @Test
    void rejectsPaidIntentForDifferentAmountOrAccount() throws Exception {
        PaymentIntent payment = mock(PaymentIntent.class);
        when(payment.getStatus()).thenReturn("succeeded");
        when(payment.getCurrency()).thenReturn("usd");
        when(payment.getAmountReceived()).thenReturn(100L);
        when(payment.getMetadata()).thenReturn(Map.of("userId", "99", "cartId", "2", "addressId", "8"));
        when(service.stripeService.retrievePaymentIntent("pi_test")).thenReturn(payment);
        assertThrows(APIException.class, () -> service.placeOrder(user.getEmail(), 8L, "online", "Stripe", "pi_test", "succeeded", "ok"));
        verify(service.orderRepository, never()).save(any(Order.class));
    }

    @Test
    void confirmingSamePaymentReturnsExistingOrderWithoutDuplicate() {
        Order existingOrder = new Order();
        existingOrder.setOrderId(22L);
        existingOrder.setEmail(user.getEmail());
        Payment existing = new Payment();
        existing.setOrder(existingOrder);
        OrderDTO dto = new OrderDTO();
        dto.setOrderId(22L);
        when(service.paymentRepository.findFirstByPgPaymentIdOrderByPaymentIdAsc("pi_test")).thenReturn(Optional.of(existing));
        when(service.modelMapper.map(existingOrder, OrderDTO.class)).thenReturn(dto);
        assertEquals(22L, service.placeOrder(user.getEmail(), null, "online", "Stripe", "pi_test", null, null).getOrderId().longValue());
        verifyNoInteractions(service.stripeService);
        verify(service.orderRepository, never()).save(any(Order.class));
    }
}
