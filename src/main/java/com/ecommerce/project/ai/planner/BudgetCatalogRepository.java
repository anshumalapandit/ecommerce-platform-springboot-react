package com.ecommerce.project.ai.planner;

import com.ecommerce.project.model.Product;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/** Project catalogue columns directly instead of loading eager cart relationships. */
public interface BudgetCatalogRepository extends Repository<Product, Long> {
    String SELECT = """
            SELECT new com.ecommerce.project.ai.planner.BudgetCatalogProduct(
                p.productId, p.productName, p.description, p.image, p.price, p.discount,
                p.specialPrice, p.quantity, c.categoryName)
            FROM Product p LEFT JOIN p.category c
            """;

    @Query(SELECT + """
            WHERE p.quantity > 0 AND p.specialPrice > 0 AND p.specialPrice <= :budget
            ORDER BY p.specialPrice ASC, p.productId ASC
            """)
    List<BudgetCatalogProduct> findAffordable(@Param("budget") double budget, Pageable pageable);

    @Query(SELECT + """
            WHERE p.productId IN :ids AND p.quantity > 0 AND p.specialPrice > 0
            """)
    List<BudgetCatalogProduct> findAvailableByIds(@Param("ids") Collection<Long> ids);
}
