package main.model;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Concept Demonstrated: Encapsulation
 * Represents a customer purchase order.
 */
public class Order {
    private String orderId;
    private String buyerId;
    private String cropName;
    private double requestedQuantityKg;
    private double totalAmount;
    private LocalDateTime orderDate;
    private String status; // 'CONFIRMED', 'CANCELLED', 'REJECTED'

    public Order(String orderId, String buyerId, String cropName,
                 double requestedQuantityKg, double totalAmount,
                 LocalDateTime orderDate, String status) {
        this.orderId = orderId;
        this.buyerId = buyerId;
        this.cropName = cropName;
        this.requestedQuantityKg = requestedQuantityKg;
        this.totalAmount = totalAmount;
        this.orderDate = orderDate;
        this.status = status;
    }

    public String getOrderId() {
        return orderId;
    }

    public void setOrderId(String orderId) {
        this.orderId = orderId;
    }

    public String getBuyerId() {
        return buyerId;
    }

    public void setBuyerId(String buyerId) {
        this.buyerId = buyerId;
    }

    public String getCropName() {
        return cropName;
    }

    public void setCropName(String cropName) {
        this.cropName = cropName;
    }

    public double getRequestedQuantityKg() {
        return requestedQuantityKg;
    }

    public void setRequestedQuantityKg(double requestedQuantityKg) {
        this.requestedQuantityKg = requestedQuantityKg;
    }

    public double getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(double totalAmount) {
        this.totalAmount = totalAmount;
    }

    public LocalDateTime getOrderDate() {
        return orderDate;
    }

    public void setOrderDate(LocalDateTime orderDate) {
        this.orderDate = orderDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    @Override
    public String toString() {
        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
        return String.format("[Order] ID: %-7s | Buyer: %-6s | Crop: %-10s | Qty: %6.1f kg | Total: ₹%8.2f | Date: %s | Status: %s",
                orderId, buyerId, cropName, requestedQuantityKg, totalAmount, orderDate.format(dtf), status);
    }
}
