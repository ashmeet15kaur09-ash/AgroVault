package main.model;

import java.time.LocalDate;

/**
 * Concepts Demonstrated: Comparable interface & Encapsulation
 * Represents a single batch of farm produce with an expiry date for FEFO logic.
 */
public class ProduceBatch implements Comparable<ProduceBatch> {
    private String batchId;
    private String farmerId;
    private String cropName;
    private double quantityKg;
    private double initialQuantityKg;
    private LocalDate expiryDate;
    private String roomId;
    private double pricePerKg;
    private String status; // 'AVAILABLE', 'DEPLETED', 'TRANSFERRED'

    public ProduceBatch(String batchId, String farmerId, String cropName, double quantityKg,
                        double initialQuantityKg, LocalDate expiryDate, String roomId,
                        double pricePerKg, String status) {
        this.batchId = batchId;
        this.farmerId = farmerId;
        this.cropName = cropName;
        this.quantityKg = quantityKg;
        this.initialQuantityKg = initialQuantityKg;
        this.expiryDate = expiryDate;
        this.roomId = roomId;
        this.pricePerKg = pricePerKg;
        this.status = status;
    }

    public String getBatchId() {
        return batchId;
    }

    public void setBatchId(String batchId) {
        this.batchId = batchId;
    }

    public String getFarmerId() {
        return farmerId;
    }

    public void setFarmerId(String farmerId) {
        this.farmerId = farmerId;
    }

    public String getCropName() {
        return cropName;
    }

    public void setCropName(String cropName) {
        this.cropName = cropName;
    }

    public double getQuantityKg() {
        return quantityKg;
    }

    public void setQuantityKg(double quantityKg) {
        this.quantityKg = quantityKg;
        if (this.quantityKg <= 0.0) {
            this.status = "DEPLETED";
        }
    }

    public double getInitialQuantityKg() {
        return initialQuantityKg;
    }

    public void setInitialQuantityKg(double initialQuantityKg) {
        this.initialQuantityKg = initialQuantityKg;
    }

    public LocalDate getExpiryDate() {
        return expiryDate;
    }

    public void setExpiryDate(LocalDate expiryDate) {
        this.expiryDate = expiryDate;
    }

    public String getRoomId() {
        return roomId;
    }

    public void setRoomId(String roomId) {
        this.roomId = roomId;
    }

    public double getPricePerKg() {
        return pricePerKg;
    }

    public void setPricePerKg(double pricePerKg) {
        this.pricePerKg = pricePerKg;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    /**
     * Natural Ordering for FEFO (First Expiring, First Out):
     * PriorityQueue prioritizes the batch with the earliest expiry date.
     */
    @Override
    public int compareTo(ProduceBatch other) {
        return this.expiryDate.compareTo(other.expiryDate);
    }

    @Override
    public String toString() {
        return String.format("[Batch] ID: %-7s | Crop: %-10s | Farmer: %-5s | Qty: %6.1f kg | Expiry: %s | Room: %-5s | ₹%.2f/kg | Status: %s",
                batchId, cropName, farmerId, quantityKg, expiryDate, roomId, pricePerKg, status);
    }
}
