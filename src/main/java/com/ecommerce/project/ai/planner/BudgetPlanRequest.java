package com.ecommerce.project.ai.planner;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record BudgetPlanRequest(
        @NotBlank(message = "Describe what you are shopping for.")
        @Size(max = 300, message = "Keep your shopping request under 300 characters.")
        String needs,
        @NotNull(message = "Enter a budget in USD.")
        @DecimalMin(value = "0.01", message = "Budget must be at least $0.01.")
        @DecimalMax(value = "1000000.00", message = "Budget cannot exceed $1,000,000.")
        @Digits(integer = 7, fraction = 2, message = "Enter a budget with at most two decimal places.")
        BigDecimal budget
) {}
