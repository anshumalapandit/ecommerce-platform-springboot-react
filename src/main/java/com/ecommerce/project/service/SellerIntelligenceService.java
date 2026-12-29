package com.ecommerce.project.service;

import com.ecommerce.project.model.AppRole;
import com.ecommerce.project.model.User;
import com.ecommerce.project.payload.SellerIntelligenceResponse;
import com.ecommerce.project.payload.SellerIntelligenceResponse.*;
import com.ecommerce.project.repositories.SellerIntelligenceRepository;
import com.ecommerce.project.util.AuthUtil;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class SellerIntelligenceService {
    private static final int LOW_STOCK = 5;
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2);
    private final SellerIntelligenceRepository data;
    private final AuthUtil auth;

    public SellerIntelligenceService(SellerIntelligenceRepository data, AuthUtil auth) {
        this.data = data;
        this.auth = auth;
    }

    @Transactional(readOnly = true)
    public SellerIntelligenceResponse getDashboard(int days) {
        User seller = auth.loggedInUser();
        // Spring's /api/seller guard also allows admins; this dashboard is for sellers only.
        if (seller.getRoles() == null || seller.getRoles().stream().noneMatch(r -> r.getRoleName() == AppRole.ROLE_SELLER)
                || seller.getRoles().stream().anyMatch(r -> r.getRoleName() == AppRole.ROLE_ADMIN)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seller account required");
        }
        if (!Set.of(7, 30, 90).contains(days)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose 7, 30 or 90 days");
        }
        long sellerId = seller.getUserId();
        LocalDate through = LocalDate.now();
        LocalDate from = through.minusDays(days - 1);

        Map<LocalDate, RevenueDay> byDate = new HashMap<>();
        for (Object[] row : data.revenueDays(sellerId, from, through)) {
            LocalDate date = (LocalDate) row[0];
            byDate.put(date, new RevenueDay(date.toString(), money(row[1]), number(row[2]), number(row[3])));
        }
        List<RevenueDay> trend = new ArrayList<>(days);
        BigDecimal revenue = ZERO;
        long orders = 0;
        long units = 0;
        for (LocalDate day = from; !day.isAfter(through); day = day.plusDays(1)) {
            RevenueDay row = byDate.getOrDefault(day, new RevenueDay(day.toString(), ZERO, 0, 0));
            trend.add(row);
            revenue = revenue.add(row.revenue());
            orders += row.orders();
            units += row.units();
        }
        List<BestSeller> best = data.bestSellers(sellerId, from, through).stream()
                .map(row -> new BestSeller(number(row[0]), (String) row[1], number(row[2]), money(row[3])))
                .toList();
        long productCount = data.countProducts(sellerId);
        long lowStockCount = data.countLowStock(sellerId, LOW_STOCK);
        List<LowStockProduct> low = data.lowStockProducts(sellerId, LOW_STOCK).stream()
                .map(row -> new LowStockProduct(number(row[0]), (String) row[1], Math.max(0, ((Number) row[2]).intValue())))
                .toList();

        List<Insight> insights = new ArrayList<>();
        if (productCount == 0) {
            insights.add(new Insight("Start your catalog", "Add your first product so customers can discover your store."));
        } else if (lowStockCount > 0) {
            insights.add(new Insight("Restock inventory", lowStockCount + " product(s) have " + LOW_STOCK
                    + " or fewer units. Review stock levels before running promotions."));
        } else {
            insights.add(new Insight("Stock looks healthy", "No product in your catalog is at or below the low-stock threshold."));
        }
        if (!best.isEmpty()) {
            BestSeller top = best.get(0);
            insights.add(new Insight("Focus on your bestselling item",
                    top.productName() + " sold " + top.units() + " unit(s) in this period. Consider featuring it in your catalog."));
        } else {
            insights.add(new Insight("No paid sales in this period", "Review listings and pricing; try a longer date range for more sales history."));
        }

        return new SellerIntelligenceResponse("USD", from.toString(), through.toString(), LOW_STOCK, revenue, orders, units,
                productCount, lowStockCount, trend, best, low, insights);
    }

    private static long number(Object value) {
        return value == null ? 0 : ((Number) value).longValue();
    }

    private static BigDecimal money(Object value) {
        return value == null ? ZERO : new BigDecimal(value.toString()).setScale(2, RoundingMode.HALF_UP);
    }
}
