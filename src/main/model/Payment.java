package main.model;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Concept Demonstrated: Encapsulation
 * Represents a payment record crediting a farmer for their supplied produce.
 */
public class Payment {
    private String paymentId;
    private String orderId;
    private String farmerId;
    private double amountPaid;
    private LocalDateTime paymentDate;
    private String status; // 'CREDITED', 'PENDING'

    public Payment(String paymentId, String orderId, String farmerId,
                   double amountPaid, LocalDateTime paymentDate, String status) {
        this.paymentId = paymentId;
        this.orderId = orderId;
        this.farmerId = farmerId;
        this.amountPaid = amountPaid;
        this.paymentDate = paymentDate;
        this.status = status;
    }

    public String getPaymentId() {
        return paymentId;
    }

    public void setPaymentId(String paymentId) {
        this.paymentId = paymentId;
    }

    public String getOrderId() {
        return orderId;
    }

    public void setOrderId(String orderId) {
        this.orderId = orderId;
    }

    public String getFarmerId() {
        return farmerId;
    }

    public void setFarmerId(String farmerId) {
        this.farmerId = farmerId;
    }

    public double getAmountPaid() {
        return amountPaid;
    }

    public void setAmountPaid(double amountPaid) {
        this.amountPaid = amountPaid;
    }

    public LocalDateTime getPaymentDate() {
        return paymentDate;
    }

    public void setPaymentDate(LocalDateTime paymentDate) {
        this.paymentDate = paymentDate;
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
        return String.format("[Payment] ID: %-7s | Farmer: %-6s | Order: %-7s | Amount: ₹%8.2f | Date: %s | Status: %s",
                paymentId, farmerId, orderId, amountPaid, paymentDate.format(dtf), status);
    }
}
