package com.ecommerce.project.ai.planner;

import java.math.BigDecimal;
import java.util.List;

public record BudgetPlanResponse(String mode, String message, BigDecimal budget, BigDecimal total,
                                 BigDecimal remainingBudget, List<PlanItem> items) {
    public record PlanItem(Long productId, String productName, String description, String image,
                           String categoryName, int stockQuantity, int quantity,
                           BigDecimal price, BigDecimal specialPrice, double discount,
                           BigDecimal lineTotal, String reason) {}
}
