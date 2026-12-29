package com.ecommerce.project.controller;

import com.ecommerce.project.payload.SellerIntelligenceResponse;
import com.ecommerce.project.service.SellerIntelligenceService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/seller")
public class SellerIntelligenceController {
    private final SellerIntelligenceService service;

    public SellerIntelligenceController(SellerIntelligenceService service) {
        this.service = service;
    }

    @GetMapping("/intelligence")
    public SellerIntelligenceResponse intelligence(@RequestParam(defaultValue = "30") int days) {
        return service.getDashboard(days);
    }
}
