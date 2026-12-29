package com.ecommerce.project.payload;

import java.math.BigDecimal;
import java.util.List;

public record SellerIntelligenceResponse(
        String currency, String from, String through, int lowStockThreshold,
        BigDecimal revenue, long orders, long itemsSold, long productCount, long lowStockCount,
        List<RevenueDay> revenueTrend, List<BestSeller> bestSellers,
        List<LowStockProduct> lowStockProducts, List<Insight> insights) {

    public record RevenueDay(String date, BigDecimal revenue, long orders, long units) {}
    public record BestSeller(long productId, String productName, long units, BigDecimal revenue) {}
    public record LowStockProduct(long productId, String productName, int quantity) {}
    public record Insight(String title, String message) {}
}
