package com.ecommerce.project.ai.planner;

/** Contains only public product listing information, never seller/customer details or cart data. */
public record BudgetCatalogProduct(Long productId, String productName, String description, String image,
                                   double price, double discount, double specialPrice, Integer quantity,
                                   String categoryName) {}
