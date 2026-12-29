package com.ecommerce.project.ai.planner;

import com.ecommerce.project.ai.AiGateway;
import com.ecommerce.project.ai.AiUnavailableException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class BudgetPlannerServiceTests {
    private BudgetCatalogRepository catalogue;
    private AiGateway ai;
    private BudgetPlannerService planner;

    private static final BudgetCatalogProduct LIPSTICK =
            new BudgetCatalogProduct(1L, "Red Lipstick", "Classic red makeup", "lipstick.jpg",
                    35, 0, 35, 4, "Makeup");
    private static final BudgetCatalogProduct MASCARA =
            new BudgetCatalogProduct(2L, "Mascara", "Everyday makeup", "mascara.jpg",
                    20, 0, 20, 6, "Makeup");

    @BeforeEach
    void setup() {
        catalogue = mock(BudgetCatalogRepository.class);
        ai = mock(AiGateway.class);
        planner = new BudgetPlannerService(catalogue, ai);
    }

    @Test
    void plansRealCombinationAndComputesPricesFromCurrentProducts() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(catalogue.findAvailableByIds(any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(ai.generateText(anyString(), anyString())).thenReturn(
                """
                {"items":[{"productId":1,"quantity":1},{"productId":2,"quantity":2}]}
                """);

        BudgetPlanResponse response = planner.plan(request("80.00"));
        assertEquals("ai", response.mode());
        assertEquals(new BigDecimal("75.00"), response.total());
        assertEquals(new BigDecimal("5.00"), response.remainingBudget());
        assertEquals("Red Lipstick", response.items().get(0).productName());
        assertEquals(2, response.items().get(1).quantity());
        assertEquals(6, response.items().get(1).stockQuantity());
        verify(catalogue).findAvailableByIds(List.of(1L, 2L));
    }

    @Test
    void inventedIdTriggersTransparentCatalogFallback() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(catalogue.findAvailableByIds(any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(ai.generateText(anyString(), anyString())).thenReturn(
                """
                {"items":[{"productId":999,"quantity":1}]}
                """);
        BudgetPlanResponse response = planner.plan(request("80.00"));
        assertEquals("catalog", response.mode());
        assertFalse(response.items().isEmpty());
        assertTrue(response.items().stream().allMatch(i -> i.productId() == 1L || i.productId() == 2L));
        assertTrue(response.total().compareTo(response.budget()) <= 0);
        verify(catalogue, never()).findAvailableByIds(List.of(999L));
    }

    @Test
    void overBudgetAndDuplicateIdsCannotEscapeValidation() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(catalogue.findAvailableByIds(any())).thenReturn(List.of(LIPSTICK, MASCARA));
        for (String invalid : List.of(
                "{\"items\":[{\"productId\":1,\"quantity\":2}]}",
                "{\"items\":[{\"productId\":1,\"quantity\":1},{\"productId\":1,\"quantity\":1}]}",
                "{\"items\":[{\"productId\":1,\"quantity\":0}]}",
                "{\"items\":[{\"productId\":1,\"quantity\":1.5}]}",
                "{\"items\":[{\"productId\":1,\"quantity\":1}],\"total\":1}"
        )) {
            when(ai.generateText(anyString(), anyString())).thenReturn(invalid);
            BudgetPlanResponse response = planner.plan(request("40.00"));
            assertEquals("catalog", response.mode(), invalid);
            assertTrue(response.total().compareTo(response.budget()) <= 0, invalid);
            assertTrue(response.items().stream().allMatch(item -> item.quantity() <= item.stockQuantity()));
        }
    }

    @Test
    void changedDatabasePriceAndStockCannotProduceInvalidPlan() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        BudgetCatalogProduct changed = new BudgetCatalogProduct(1L, "Red Lipstick", "Classic red makeup",
                "lipstick.jpg", 100, 0, 100, 1, "Makeup");
        when(catalogue.findAvailableByIds(any())).thenReturn(List.of(changed, MASCARA));
        when(ai.generateText(anyString(), anyString())).thenReturn(
                "{\"items\":[{\"productId\":1,\"quantity\":2}]}");
        BudgetPlanResponse response = planner.plan(request("80.00"));
        assertEquals("catalog", response.mode());
        assertTrue(response.total().compareTo(response.budget()) <= 0);
        assertTrue(response.items().stream().noneMatch(item -> item.productId() == 1L));
    }

    @Test
    void unavailableProviderUsesKeywordMatchAndDoesNotFillWithUnrelatedProducts() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(catalogue.findAvailableByIds(any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(ai.generateText(anyString(), anyString())).thenThrow(new AiUnavailableException("No key"));
        BudgetPlanResponse response = planner.plan(new BudgetPlanRequest("red lipstick", new BigDecimal("80.00")));
        assertEquals("catalog", response.mode());
        assertEquals(List.of(1L), response.items().stream().map(BudgetPlanResponse.PlanItem::productId).toList());
        assertEquals(new BigDecimal("35.00"), response.total());
    }

    @Test
    void noStockOrAffordableProductsSkipsProvider() {
        BudgetCatalogProduct empty = new BudgetCatalogProduct(3L, "Sold out product", "", "",
                10, 0, 10, 0, "Makeup");
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(empty));
        BudgetPlanResponse response = planner.plan(request("80.00"));
        assertTrue(response.items().isEmpty());
        assertEquals(new BigDecimal("0.00"), response.total());
        assertEquals(new BigDecimal("80.00"), response.remainingBudget());
        verifyNoInteractions(ai);
    }

    @Test
    void noAiMatchRemainsAnEmptyPlanRatherThanForcingProducts() {
        when(catalogue.findAffordable(anyDouble(), any())).thenReturn(List.of(LIPSTICK, MASCARA));
        when(ai.generateText(anyString(), anyString())).thenReturn("{\"items\":[]}");
        BudgetPlanResponse response = planner.plan(request("80.00"));
        assertEquals("ai", response.mode());
        assertTrue(response.items().isEmpty());
        assertEquals(new BigDecimal("80.00"), response.remainingBudget());
    }

    private static BudgetPlanRequest request(String budget) {
        return new BudgetPlanRequest("Everyday makeup with lipstick and mascara", new BigDecimal(budget));
    }
}
