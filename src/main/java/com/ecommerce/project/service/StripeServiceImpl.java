package com.ecommerce.project.service;

import com.ecommerce.project.payload.StripePaymentDto;
import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.Customer;
import com.stripe.model.CustomerCollection;
import com.stripe.model.PaymentIntent;
import com.stripe.param.CustomerCreateParams;
import com.stripe.param.CustomerListParams;
import com.stripe.param.PaymentIntentCreateParams;
import jakarta.annotation.PostConstruct;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import com.ecommerce.project.exceptions.APIException;
import com.ecommerce.project.repositories.CartRepository;
import com.ecommerce.project.repositories.AddressRepository;
import com.ecommerce.project.util.AuthUtil;
import java.util.Objects;
import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@Transactional
public class StripeServiceImpl implements StripeService {

    @Value("${stripe.secret.key}")
    private String stripeApiKey;

    @PostConstruct
    public void init(){
        Stripe.apiKey = stripeApiKey;
    }

    @Autowired CartRepository carts;
    @Autowired AddressRepository addresses;
    @Autowired AuthUtil authUtil;

    @Override
    public PaymentIntent paymentIntent(StripePaymentDto request) throws StripeException {
        var user = authUtil.loggedInUser();
        var cart = carts.findCartByEmail(user.getEmail());
        if (cart == null || cart.getCartItems().isEmpty()) throw new APIException("Cart is empty");
        if (request.getAddress() == null || request.getAddress().getAddressId() == null) {
            throw new APIException("Select a checkout address");
        }
        var address = addresses.findById(request.getAddress().getAddressId())
                .orElseThrow(() -> new APIException("Checkout address does not exist"));
        if (address.getUser() == null || !Objects.equals(address.getUser().getUserId(), user.getUserId())) {
            throw new org.springframework.security.access.AccessDeniedException("Invalid checkout address");
        }
        long amount = BigDecimal.valueOf(cart.getTotalPrice()).movePointRight(2)
                .setScale(0, RoundingMode.HALF_UP).longValueExact();
        if (amount <= 0) throw new APIException("Cart total must be positive");
        CustomerCollection customers = Customer.list(CustomerListParams.builder().setEmail(user.getEmail()).setLimit(1L).build());
        Customer customer;
        if (customers.getData().isEmpty()) {
            customer = Customer.create(CustomerCreateParams.builder()
                    .setEmail(user.getEmail()).setName(user.getUserName())
                    .setAddress(CustomerCreateParams.Address.builder()
                            .setLine1(address.getStreet()).setCity(address.getCity())
                            .setState(address.getState()).setPostalCode(address.getPincode())
                            .setCountry(address.getCountry()).build())
                    .build());
        } else {
            customer = customers.getData().get(0);
        }
        PaymentIntentCreateParams params = PaymentIntentCreateParams.builder()
                .setAmount(amount)
                .setCurrency("usd")
                .setCustomer(customer.getId())
                .setDescription("E-Shop order")
                .putMetadata("userId", user.getUserId().toString())
                .putMetadata("cartId", cart.getCartId().toString())
                .putMetadata("addressId", address.getAddressId().toString())
                .addPaymentMethodType("card")
                .build();
        return PaymentIntent.create(params);
    }

    @Override
    public PaymentIntent retrievePaymentIntent(String paymentIntentId) throws StripeException {
        return PaymentIntent.retrieve(paymentIntentId);
    }
}
