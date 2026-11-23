package main.model;

import java.util.List;

/**
 * Encapsulates the complete result of a successfully placed and allocated bulk order.
 */
public class OrderResult {
    private final Order order;
    private final List<OrderAllocation> allocations;
    private final List<Payment> payments;

    public OrderResult(Order order, List<OrderAllocation> allocations, List<Payment> payments) {
        this.order = order;
        this.allocations = allocations;
        this.payments = payments;
    }

    public Order getOrder() {
        return order;
    }

    public List<OrderAllocation> getAllocations() {
        return allocations;
    }

    public List<Payment> getPayments() {
        return payments;
    }
}
