package com.ecommerce.project.repositories;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/** Read-only projections keep other sellers' information and buyer details out of the response. */
@Repository
public class SellerIntelligenceRepository {
    @PersistenceContext
    private EntityManager em;

    private static final String ELIGIBLE_ITEMS = """
            from OrderItem i join i.order o join o.payment pay join i.product p
            where p.user.userId = :sellerId
              and o.orderDate between :from and :through
              and lower(pay.pgStatus) = 'succeeded'
              and o.orderStatus in ('Accepted', 'Pending', 'Processing', 'Shipped', 'Delivered')
              and i.quantity > 0 and i.orderedProductPrice >= 0
            """;

    public List<Object[]> revenueDays(long sellerId, LocalDate from, LocalDate through) {
        return em.createQuery("""
                select o.orderDate, sum(i.orderedProductPrice * i.quantity),
                       count(distinct o.orderId), sum(i.quantity)
                """ + ELIGIBLE_ITEMS + "group by o.orderDate order by o.orderDate", Object[].class)
                .setParameter("sellerId", sellerId).setParameter("from", from).setParameter("through", through)
                .getResultList();
    }

    public List<Object[]> bestSellers(long sellerId, LocalDate from, LocalDate through) {
        return em.createQuery("""
                select p.productId, p.productName, sum(i.quantity), sum(i.orderedProductPrice * i.quantity)
                """ + ELIGIBLE_ITEMS + """
                group by p.productId, p.productName
                order by sum(i.quantity) desc, sum(i.orderedProductPrice * i.quantity) desc, p.productId asc
                """, Object[].class)
                .setParameter("sellerId", sellerId).setParameter("from", from).setParameter("through", through)
                .setMaxResults(5).getResultList();
    }

    public long countProducts(long sellerId) {
        return em.createQuery("select count(p) from Product p where p.user.userId = :sellerId", Long.class)
                .setParameter("sellerId", sellerId).getSingleResult();
    }

    public long countLowStock(long sellerId, int threshold) {
        return em.createQuery("""
                select count(p) from Product p where p.user.userId = :sellerId and coalesce(p.quantity, 0) <= :threshold
                """, Long.class).setParameter("sellerId", sellerId).setParameter("threshold", threshold)
                .getSingleResult();
    }

    public List<Object[]> lowStockProducts(long sellerId, int threshold) {
        return em.createQuery("""
                select p.productId, p.productName, coalesce(p.quantity, 0) from Product p
                where p.user.userId = :sellerId and coalesce(p.quantity, 0) <= :threshold
                order by coalesce(p.quantity, 0) asc, p.productId asc
                """, Object[].class).setParameter("sellerId", sellerId).setParameter("threshold", threshold)
                .setMaxResults(10).getResultList();
    }
}
