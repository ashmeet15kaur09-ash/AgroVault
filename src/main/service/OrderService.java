package main.service;

import main.dao.BuyerDAO;
import main.dao.FarmerDAO;
import main.dao.OrderAllocationDAO;
import main.dao.OrderDAO;
import main.dao.PaymentDAO;
import main.dao.ProduceBatchDAO;
import main.model.Buyer;
import main.model.Order;
import main.model.OrderAllocation;
import main.model.OrderResult;
import main.model.Payment;
import main.model.ProduceBatch;
import main.util.DatabaseConnection;
import main.util.InsufficientStockException;
import main.util.ValidationException;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Concepts Demonstrated:
 * 1. Multithreading Synchronization: synchronized method prevents race conditions on stock allocation.
 * 2. JDBC Transactions: setAutoCommit(false), commit(), and rollback().
 * 3. FEFO Allocation: PriorityQueue ordering produce by earliest expiry.
 * 4. Exception Handling: Custom InsufficientStockException and ValidationException.
 */
public class OrderService {

    private final OrderDAO orderDAO;
    private final OrderAllocationDAO allocationDAO;
    private final ProduceBatchDAO batchDAO;
    private final FarmerDAO farmerDAO;
    private final PaymentDAO paymentDAO;
    private final BuyerDAO buyerDAO;

    public OrderService(OrderDAO orderDAO, OrderAllocationDAO allocationDAO,
                        ProduceBatchDAO batchDAO, FarmerDAO farmerDAO,
                        PaymentDAO paymentDAO, BuyerDAO buyerDAO) {
        this.orderDAO = orderDAO;
        this.allocationDAO = allocationDAO;
        this.batchDAO = batchDAO;
        this.farmerDAO = farmerDAO;
        this.paymentDAO = paymentDAO;
        this.buyerDAO = buyerDAO;
    }

    /**
     * Concept Demonstrated: Synchronization
     * Synchronized method ensures atomic stock verification and allocation,
     * preventing two concurrent buyer threads from double-booking identical stock.
     */
    public synchronized OrderResult placeBulkOrder(String orderId, String buyerId, String cropName,
                                                  double requestedQuantityKg)
            throws InsufficientStockException, ValidationException, SQLException {
        return placeBulkOrder(orderId, buyerId, cropName, requestedQuantityKg, false, null);
    }

    /**
     * Overloaded synchronized FEFO order placement supporting AI dynamic shelf-life markdown pricing.
     */
    public synchronized OrderResult placeBulkOrder(String orderId, String buyerId, String cropName,
                                                  double requestedQuantityKg,
                                                  boolean applyDynamicDiscount,
                                                  Map<String, Double> dynamicUnitPriceOverrides)
            throws InsufficientStockException, ValidationException, SQLException {

        // 1. Validations
        if (orderId == null || orderId.trim().isEmpty()) {
            throw new ValidationException("Order ID cannot be empty.");
        }
        Buyer buyer = buyerDAO.findById(buyerId);
        if (buyer == null) {
            throw new ValidationException("Buyer ID '" + buyerId + "' is not registered.");
        }
        if (cropName == null || cropName.trim().isEmpty()) {
            throw new ValidationException("Crop name cannot be empty.");
        }
        if (requestedQuantityKg <= 0.0) {
            throw new ValidationException("Requested quantity must be greater than 0 kg.");
        }

        // 2. Fetch available batches ordered by Expiry Date (FEFO) via PriorityQueue
        PriorityQueue<ProduceBatch> fefoQueue = batchDAO.getAvailableBatchesFEFO(cropName);

        // Calculate total available stock across all batches
        double totalAvailable = 0.0;
        for (ProduceBatch batch : fefoQueue) {
            totalAvailable += batch.getQuantityKg();
        }

        if (totalAvailable < requestedQuantityKg) {
            throw new InsufficientStockException(String.format(
                    "Insufficient stock for '%s'. Requested: %.1f kg, Available: %.1f kg.",
                    cropName, requestedQuantityKg, totalAvailable));
        }

        // 3. Plan FEFO allocation & Fair Distribution
        double remainingNeeded = requestedQuantityKg;
        double calculatedTotalAmount = 0.0;
        List<OrderAllocation> allocations = new ArrayList<>();
        List<Payment> payments = new ArrayList<>();
        List<BatchDeductionPlan> deductionPlans = new ArrayList<>();

        LocalDateTime now = LocalDateTime.now();
        int allocIndex = 1;
        int payIndex = 1;

        while (remainingNeeded > 0 && !fefoQueue.isEmpty()) {
            ProduceBatch batch = fefoQueue.poll();
            double takeQty = Math.min(batch.getQuantityKg(), remainingNeeded);
            double effectiveUnitPrice = computeEffectiveUnitPrice(batch, applyDynamicDiscount, dynamicUnitPriceOverrides);
            double itemCost = Math.round(takeQty * effectiveUnitPrice * 100.0) / 100.0;

            calculatedTotalAmount += itemCost;
            remainingNeeded -= takeQty;

            String allocId = String.format("ALC%06d-%d", System.currentTimeMillis() % 1000000L, allocIndex++);
            OrderAllocation allocation = new OrderAllocation(
                    allocId, orderId, batch.getBatchId(), batch.getFarmerId().trim(), takeQty, itemCost);
            allocations.add(allocation);

            String payId = String.format("PAY%06d-%d", System.currentTimeMillis() % 1000000L, payIndex++);
            Payment payment = new Payment(payId, orderId, batch.getFarmerId().trim(), itemCost, now, "CREDITED");
            payments.add(payment);

            deductionPlans.add(new BatchDeductionPlan(batch, takeQty));
        }

        Order order = new Order(orderId, buyerId, cropName, requestedQuantityKg, calculatedTotalAmount, now, "CONFIRMED");

        // 4. Concept Demonstrated: JDBC Transactions (ACID Properties)
        // Ensure Order, Allocations, Inventory Deductions, and Farmer Payments succeed atomically.
        Connection conn = null;
        try {
            // Attempt to obtain database connection
            try {
                conn = DatabaseConnection.getConnection();
                if (conn != null) {
                    conn.setAutoCommit(false); // Begin JDBC Transaction
                }
            } catch (SQLException e) {
                // MySQL is offline: in-memory persistence will proceed
                conn = null;
            }

            // Persist Order
            orderDAO.save(order, conn);

            // Persist Allocations, Deduct Batches, Credit Payments
            for (int i = 0; i < allocations.size(); i++) {
                OrderAllocation alloc = allocations.get(i);
                BatchDeductionPlan plan = deductionPlans.get(i);
                Payment payment = payments.get(i);

                // Save allocation record
                allocationDAO.save(alloc, conn);

                // Deduct inventory batch
                double newQty = plan.batch.getQuantityKg() - plan.deductQty;
                String newStatus = (newQty <= 0.0) ? "DEPLETED" : "AVAILABLE";
                batchDAO.updateQuantity(plan.batch.getBatchId(), newQty, newStatus, conn);

                // Save payment and credit farmer earnings
                paymentDAO.save(payment, conn);
                farmerDAO.updateEarnings(alloc.getFarmerId(), alloc.getAmount(), conn);
            }

            // Commit transaction if database connection is active
            if (conn != null) {
                conn.commit(); // Transaction committed successfully!
            }

        } catch (Exception ex) {
            // Rollback in case of any database or persistence failure
            if (conn != null) {
                try {
                    conn.rollback(); // Transaction rolled back!
                } catch (SQLException rollbackEx) {
                    System.err.println("[ERROR] Failed to rollback transaction: " + rollbackEx.getMessage());
                }
            }
            throw new SQLException("Transaction aborted and rolled back: " + ex.getMessage(), ex);
        } finally {
            // Clean up database resources
            if (conn != null) {
                try {
                    conn.setAutoCommit(true);
                    conn.close();
                } catch (SQLException closeEx) {
                    System.err.println("[WARN] Error closing connection: " + closeEx.getMessage());
                }
            }
        }

        return new OrderResult(order, allocations, payments);
    }

    public List<Order> getAllOrders() {
        return orderDAO.findAll();
    }

    public List<OrderAllocation> getAllAllocations() {
        return allocationDAO.findAll();
    }

    public List<OrderAllocation> getOrderAllocations(String orderId) {
        return allocationDAO.findByOrderId(orderId);
    }

    public List<Payment> getAllPayments() {
        return paymentDAO.findAll();
    }

    /**
     * Computes effective unit price using AI-suggested overrides or FEFO shelf-life markdown rules.
     */
    public double computeEffectiveUnitPrice(ProduceBatch batch,
                                            boolean applyDynamicDiscount,
                                            Map<String, Double> dynamicUnitPriceOverrides) {
        if (!applyDynamicDiscount) {
            return batch.getPricePerKg();
        }
        if (dynamicUnitPriceOverrides != null && dynamicUnitPriceOverrides.containsKey(batch.getBatchId())) {
            return dynamicUnitPriceOverrides.get(batch.getBatchId());
        }
        long daysLeft = Math.max(0, ChronoUnit.DAYS.between(LocalDate.now(), batch.getExpiryDate()));
        double discountRate = (daysLeft <= 1) ? 0.50 : (daysLeft <= 2) ? 0.35 : (daysLeft <= 4) ? 0.15 : 0.0;
        return Math.round(batch.getPricePerKg() * (1.0 - discountRate) * 100.0) / 100.0;
    }

    // Helper class to store batch deduction planning
    private static class BatchDeductionPlan {
        final ProduceBatch batch;
        final double deductQty;

        BatchDeductionPlan(ProduceBatch batch, double deductQty) {
            this.batch = batch;
            this.deductQty = deductQty;
        }
    }
}
