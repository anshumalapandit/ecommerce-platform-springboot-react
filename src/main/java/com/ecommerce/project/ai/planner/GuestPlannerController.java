package com.ecommerce.project.ai.planner;

import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Anonymous preview only; authenticated shoppers use the customer planner endpoint. */
@RestController
public class GuestPlannerController {
    private final BudgetPlannerService planner;
    private final GuestPlannerTrial trial;

    public GuestPlannerController(BudgetPlannerService planner, GuestPlannerTrial trial) {
        this.planner = planner;
        this.trial = trial;
    }

    @PostMapping("/api/public/ai/budget-preview")
    public ResponseEntity<?> preview(@Valid @RequestBody BudgetPlanRequest request,
                                     @CookieValue(name = GuestPlannerTrial.COOKIE_NAME, required = false) String cookie) {
        if (trial.hasUsed(cookie)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .header(HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(Map.of("code", "GUEST_TRIAL_USED",
                            "message", "You've used your free preview. Sign in as a customer to create another plan."));
        }
        if (!trial.reserve()) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .header(HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(Map.of("code", "GUEST_TRIAL_QUOTA",
                            "message", "Guest previews are temporarily limited. Sign in as a customer to use the AI planner."));
        }
        BudgetPlanResponse plan = planner.preview(request);
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .header(HttpHeaders.SET_COOKIE, trial.usedCookie().toString()).body(plan);
    }
}
