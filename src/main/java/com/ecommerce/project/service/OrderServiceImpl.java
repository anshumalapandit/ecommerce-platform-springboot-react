package com.ecommerce.project.service;

import com.ecommerce.project.exceptions.APIException;
import com.ecommerce.project.exceptions.ResourceNotFoundException;
import com.ecommerce.project.model.*;
import com.ecommerce.project.payload.OrderDTO;
import com.ecommerce.project.payload.OrderItemDTO;
import com.ecommerce.project.payload.OrderResponse;
import com.ecommerce.project.repositories.*;
import com.ecommerce.project.util.AuthUtil;
import jakarta.transaction.Transactional;
import org.modelmapper.ModelMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import com.stripe.model.PaymentIntent;
import com.stripe.exception.StripeException;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import org.springframework.security.access.AccessDeniedException;

@Service
public class OrderServiceImpl implements OrderService {

    @Autowired
    CartRepository cartRepository;

    @Autowired
    AddressRepository addressRepository;

    @Autowired
    OrderItemRepository orderItemRepository;

    @Autowired
    OrderRepository orderRepository;

    @Autowired
    PaymentRepository paymentRepository;

    @Autowired
    CartService cartService;

    @Autowired
    ModelMapper modelMapper;

    @Autowired
    ProductRepository productRepository;

    @Autowired
    AuthUtil authUtil;

    @Autowired StripeService stripeService;

    @Override
    @Transactional
    public OrderDTO placeOrder(String emailId, Long addressId, String paymentMethod, String pgName, String pgPaymentId, String pgStatus, String pgResponseMessage) {
        // The cart row lock serializes repeated payment-confirmation requests.
        Cart cart = cartRepository.findCartByEmailForUpdate(emailId);
        if (pgPaymentId == null || !pgPaymentId.startsWith("pi_")) {
            throw new APIException("Invalid payment reference");
        }
        var existing = paymentRepository.findFirstByPgPaymentIdOrderByPaymentIdAsc(pgPaymentId);
        if (existing.isPresent()) {
            Order previous = existing.get().getOrder();
            if (previous == null || !Objects.equals(previous.getEmail(), emailId)) {
                throw new AccessDeniedException("This payment belongs to another account");
            }
            return modelMapper.map(previous, OrderDTO.class);
        }
        if (cart == null) {
            throw new ResourceNotFoundException("Cart", "email", emailId);
        }

        if (cart.getCartItems().isEmpty()) throw new APIException("Cart is empty");
        if (addressId == null) throw new APIException("Checkout address is required");
        Address address = addressRepository.findById(addressId)
                .orElseThrow(() -> new ResourceNotFoundException("Address", "addressId", addressId));

        if (address.getUser() == null || !Objects.equals(address.getUser().getEmail(), emailId)) {
            throw new AccessDeniedException("Address does not belong to the current user");
        }

        PaymentIntent verified;
        try {
            verified = stripeService.retrievePaymentIntent(pgPaymentId);
        } catch (StripeException exception) {
            throw new APIException("Payment could not be verified. Please try again.");
        }
        long expectedAmount = BigDecimal.valueOf(cart.getTotalPrice()).movePointRight(2)
                .setScale(0, RoundingMode.HALF_UP).longValueExact();
        if (verified == null || !"succeeded".equals(verified.getStatus())
                || !"usd".equals(verified.getCurrency())
                || !Objects.equals(verified.getAmountReceived(), expectedAmount)
                || verified.getMetadata() == null
                || !Objects.equals(verified.getMetadata().get("userId"), cart.getUser().getUserId().toString())
                || !Objects.equals(verified.getMetadata().get("cartId"), cart.getCartId().toString())
                || !Objects.equals(verified.getMetadata().get("addressId"), addressId.toString())) {
            throw new APIException("Payment does not match this checkout or has not succeeded.");
        }
        for (CartItem item : cart.getCartItems()) {
            if (item.getQuantity() == null || item.getQuantity() <= 0 || item.getProduct().getQuantity() < item.getQuantity()) {
                throw new APIException("A product is no longer available in the requested quantity.");
            }
        }

        Order order = new Order();
        order.setEmail(emailId);
        order.setOrderDate(LocalDate.now());
        order.setTotalAmount(cart.getTotalPrice());
        order.setOrderStatus("Accepted");
        order.setAddress(address);

        Payment payment = new Payment("online", pgPaymentId, verified.getStatus(), "Payment successful", "Stripe");
        payment.setOrder(order);
        payment = paymentRepository.save(payment);
        order.setPayment(payment);

        Order savedOrder = orderRepository.save(order);

        List<CartItem> cartItems = new ArrayList<>(cart.getCartItems());
        if (cartItems.isEmpty()) {
            throw new APIException("Cart is empty");
        }

        List<OrderItem> orderItems = new ArrayList<>();
        for (CartItem cartItem : cartItems) {
            OrderItem orderItem = new OrderItem();
            orderItem.setProduct(cartItem.getProduct());
            orderItem.setQuantity(cartItem.getQuantity());
            orderItem.setDiscount(cartItem.getDiscount());
            orderItem.setOrderedProductPrice(cartItem.getProductPrice());
            orderItem.setOrder(savedOrder);
            orderItems.add(orderItem);
        }

        orderItems = orderItemRepository.saveAll(orderItems);

        cartItems.forEach(item -> {
            int quantity = item.getQuantity();
            Product product = item.getProduct();

            // Reduce stock quantity
            product.setQuantity(product.getQuantity() - quantity);

            // Save product back to the database
            productRepository.save(product);

            // Remove items from cart
            cartService.deleteProductFromCart(cart.getCartId(), item.getProduct().getProductId());
        });

        OrderDTO orderDTO = modelMapper.map(savedOrder, OrderDTO.class);
        orderDTO.setOrderItems(orderItems.stream().map(item -> modelMapper.map(item, OrderItemDTO.class)).toList());

        orderDTO.setAddressId(addressId);

        return orderDTO;
    }

    @Override
    public OrderResponse getAllOrders(Integer pageNumber, Integer pageSize, String sortBy, String sortOrder) {
        Sort sortByAndOrder = sortOrder.equalsIgnoreCase("asc")
                ? Sort.by(sortBy).ascending()
                : Sort.by(sortBy).descending();
        Pageable pageDetails = PageRequest.of(pageNumber, pageSize, sortByAndOrder);
        Page<Order> pageOrders = orderRepository.findAll(pageDetails);
        List<Order> orders = pageOrders.getContent();
        List<OrderDTO> orderDTOs = orders.stream()
                .map(order -> modelMapper.map(order, OrderDTO.class))
                .toList();
        OrderResponse orderResponse = new OrderResponse();
        orderResponse.setContent(orderDTOs);
        orderResponse.setPageNumber(pageOrders.getNumber());
        orderResponse.setPageSize(pageOrders.getSize());
        orderResponse.setTotalElements(pageOrders.getTotalElements());
        orderResponse.setTotalPages(pageOrders.getTotalPages());
        orderResponse.setLastPage(pageOrders.isLast());
        return orderResponse;
    }

    @Override
    @Transactional
    public OrderDTO updateOrder(Long orderId, String status) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "orderId", orderId));
        return saveStatus(order, status);
    }

    @Override
    @Transactional
    public OrderDTO updateSellerOrder(Long orderId, String status) {
        Long sellerId = authUtil.loggedInUserId();
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "orderId", orderId));
        // Status is stored on the entire order, not on individual seller items.
        // A seller may update it only when every item belongs to that seller.
        if (order.getOrderItems().isEmpty() || !order.getOrderItems().stream()
                .allMatch(item -> belongsToSeller(item, sellerId))) {
            throw new AccessDeniedException("Only an admin can update an order shared by multiple sellers");
        }
        OrderDTO result = saveStatus(order, status);
        result.setPayment(null);
        result.setAddressId(null);
        return result;
    }

    private OrderDTO saveStatus(Order order, String status) {
        if (status == null || !Set.of("Pending", "Processing", "Shipped", "Delivered", "Cancelled", "Accepted").contains(status)) {
            throw new APIException("Invalid order status");
        }
        order.setOrderStatus(status);
        return modelMapper.map(orderRepository.save(order), OrderDTO.class);
    }

    @Override
    @Transactional
    public OrderResponse getMyOrders(Integer pageNumber, Integer pageSize, String sortBy, String sortOrder) {
        Pageable pageable = PageRequest.of(pageNumber, Math.min(pageSize, 100), Sort.by(sortBy).descending());
        Page<Order> page = orderRepository.findByEmail(authUtil.loggedInEmail(), pageable);
        List<OrderDTO> orders = page.getContent().stream()
                .map(order -> modelMapper.map(order, OrderDTO.class)).toList();
        // The customer history does not need payment IDs or an address ID.
        orders.forEach(order -> { order.setPayment(null); order.setAddressId(null); });
        return response(page, orders);
    }

    @Override
    @Transactional
    public OrderResponse getAllSellerOrders(Integer pageNumber, Integer pageSize, String sortBy, String sortOrder) {
        Sort sortByAndOrder = sortOrder.equalsIgnoreCase("asc")
                ? Sort.by(sortBy).ascending() : Sort.by(sortBy).descending();
        Pageable pageDetails = PageRequest.of(pageNumber, pageSize, sortByAndOrder);
        Long sellerId = authUtil.loggedInUserId();
        // Filter in the database before pagination, not after.
        Page<Order> page = orderRepository.findSellerOrders(sellerId, pageDetails);
        List<OrderDTO> orders = page.getContent().stream().map(order -> {
            List<OrderItem> ownItems = order.getOrderItems().stream()
                    .filter(item -> belongsToSeller(item, sellerId)).toList();
            List<OrderItemDTO> items = ownItems.stream()
                    .map(item -> modelMapper.map(item, OrderItemDTO.class)).toList();
            double subtotal = ownItems.stream()
                    .mapToDouble(item -> item.getOrderedProductPrice() * item.getQuantity()).sum();
            OrderDTO dto = new OrderDTO();
            dto.setOrderId(order.getOrderId());
            dto.setEmail(order.getEmail());
            dto.setOrderDate(order.getOrderDate());
            dto.setOrderStatus(order.getOrderStatus());
            dto.setTotalAmount(subtotal);
            dto.setOrderItems(items);
            dto.setStatusEditable(ownItems.size() == order.getOrderItems().size());
            return dto;
        }).toList();
        return response(page, orders);
    }

    private boolean belongsToSeller(OrderItem item, Long sellerId) {
        return item.getProduct() != null && item.getProduct().getUser() != null
                && Objects.equals(item.getProduct().getUser().getUserId(), sellerId);
    }

    private OrderResponse response(Page<Order> page, List<OrderDTO> orders) {
        OrderResponse response = new OrderResponse();
        response.setContent(orders);
        response.setPageNumber(page.getNumber());
        response.setPageSize(page.getSize());
        response.setTotalElements(page.getTotalElements());
        response.setTotalPages(page.getTotalPages());
        response.setLastPage(page.isLast());
        return response;
    }
}
