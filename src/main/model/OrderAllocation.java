package main.model;

/**
 * Concept Demonstrated: Encapsulation
 * Represents the portion of an order fulfilled by a specific farmer's batch.
 * Ensures complete traceability of produce from farm to buyer.
 */
public class OrderAllocation {
    private String allocationId;
    private String orderId;
    private String batchId;
    private String farmerId;
    private double allocatedQuantityKg;
    private double amount;

    public OrderAllocation(String allocationId, String orderId, String batchId,
                           String farmerId, double allocatedQuantityKg, double amount) {
        this.allocationId = allocationId;
        this.orderId = orderId;
        this.batchId = batchId;
        this.farmerId = farmerId;
        this.allocatedQuantityKg = allocatedQuantityKg;
        this.amount = amount;
    }

    public String getAllocationId() {
        return allocationId;
    }

    public void setAllocationId(String allocationId) {
        this.allocationId = allocationId;
    }

    public String getOrderId() {
        return orderId;
    }

    public void setOrderId(String orderId) {
        this.orderId = orderId;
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

    public double getAllocatedQuantityKg() {
        return allocatedQuantityKg;
    }

    public void setAllocatedQuantityKg(double allocatedQuantityKg) {
        this.allocatedQuantityKg = allocatedQuantityKg;
    }

    public double getAmount() {
        return amount;
    }

    public void setAmount(double amount) {
        this.amount = amount;
    }

    @Override
    public String toString() {
        return String.format("[Allocation] ID: %-7s | Order: %-7s | Farmer: %-6s | Batch: %-7s | Qty: %6.1f kg | Amount: ₹%8.2f",
                allocationId, orderId, farmerId, batchId, allocatedQuantityKg, amount);
    }
}
