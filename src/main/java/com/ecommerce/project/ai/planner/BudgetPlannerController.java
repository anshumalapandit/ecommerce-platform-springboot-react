package com.ecommerce.project.ai.planner;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class BudgetPlannerController {
    private final BudgetPlannerService planner;

    public BudgetPlannerController(BudgetPlannerService planner) {
        this.planner = planner;
    }

    /** Protected by the existing authenticated API security rule. Read-only with respect to purchases. */
    @PostMapping("/budget-plan")
    public BudgetPlanResponse plan(@Valid @RequestBody BudgetPlanRequest request) {
        return planner.plan(request);
    }
}
