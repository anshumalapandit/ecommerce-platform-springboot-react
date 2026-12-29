package com.ecommerce.project.service;

import com.ecommerce.project.exceptions.APIException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ProductPricingTests {
    @Test
    void computesDiscountConsistentlyForCreateAndUpdate() {
        assertEquals(800000.0, ProductPricing.discountedPrice(1000000, 20), 0.001);
        assertEquals(100.0, ProductPricing.discountedPrice(100, 0), 0.001);
        assertEquals(0.0, ProductPricing.discountedPrice(100, 100), 0.001);
        assertEquals(1799.10, ProductPricing.discountedPrice(1999, 10), 0.001);
    }

    @Test
    void rejectsInvalidPriceAndDiscount() {
        assertThrows(APIException.class, () -> ProductPricing.discountedPrice(-1, 20));
        assertThrows(APIException.class, () -> ProductPricing.discountedPrice(100, -1));
        assertThrows(APIException.class, () -> ProductPricing.discountedPrice(100, 101));
        assertThrows(APIException.class, () -> ProductPricing.discountedPrice(Double.POSITIVE_INFINITY, 20));
        assertThrows(APIException.class, () -> ProductPricing.discountedPrice(100, Double.NaN));
    }
}
