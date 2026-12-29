package com.ecommerce.project.service;

import com.ecommerce.project.exceptions.APIException;

/** Server-authoritative discount calculation shared by create and update. */
final class ProductPricing {
    private ProductPricing() {}

    static double discountedPrice(double price, double discount) {
        if (!Double.isFinite(price) || price < 0)
            throw new APIException("Enter a valid non-negative product price.");
        if (!Double.isFinite(discount) || discount < 0 || discount > 100)
            throw new APIException("Discount must be between 0 and 100 percent.");
        return price - ((discount * 0.01) * price);
    }
}
