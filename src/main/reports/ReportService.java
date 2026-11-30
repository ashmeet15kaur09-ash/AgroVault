package main.reports;

import main.dao.FarmerDAO;
import main.dao.OrderAllocationDAO;
import main.dao.OrderDAO;
import main.dao.PaymentDAO;
import main.dao.ProduceBatchDAO;
import main.model.Farmer;
import main.model.Order;
import main.model.OrderAllocation;
import main.model.Payment;
import main.model.ProduceBatch;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Concepts Demonstrated:
 * 1. Java Streams API (filter, map, collect, summingDouble, groupingBy).
 * 2. Lambda Expressions & Method References.
 * Generates agricultural business analytics and food-waste prevention metrics.
 */
public class ReportService {

    private final ProduceBatchDAO batchDAO;
    private final OrderDAO orderDAO;
    private final OrderAllocationDAO allocationDAO;
    private final FarmerDAO farmerDAO;
    private final PaymentDAO paymentDAO;

    public ReportService(ProduceBatchDAO batchDAO, OrderDAO orderDAO,
                         OrderAllocationDAO allocationDAO, FarmerDAO farmerDAO,
                         PaymentDAO paymentDAO) {
        this.batchDAO = batchDAO;
        this.orderDAO = orderDAO;
        this.allocationDAO = allocationDAO;
        this.farmerDAO = farmerDAO;
        this.paymentDAO = paymentDAO;
    }

    /**
     * Concept Demonstrated: Java Stream filter, mapToDouble, sum
     * Calculates total quantity of produce currently available in cold rooms.
     */
    public double getTotalProduceAvailableKg() {
        return batchDAO.findAll().stream()
                .filter(b -> "AVAILABLE".equalsIgnoreCase(b.getStatus()))
                .mapToDouble(ProduceBatch::getQuantityKg)
                .sum();
    }

    /**
     * Concept Demonstrated: Java Stream filter, count
     * Counts all successfully confirmed orders.
     */
    public long getTotalOrdersCompleted() {
        return orderDAO.findAll().stream()
                .filter(o -> "CONFIRMED".equalsIgnoreCase(o.getStatus()))
                .count();
    }

    /**
     * Concept Demonstrated: Java Stream mapToDouble, sum
     * Calculates total quantity of produce sold across all orders.
     */
    public double getTotalProduceSoldKg() {
        return allocationDAO.findAll().stream()
                .mapToDouble(OrderAllocation::getAllocatedQuantityKg)
                .sum();
    }

    /**
     * Concept Demonstrated: Java Stream groupingBy & summingDouble
     * Calculates total earnings grouped by each Farmer ID.
     */
    public Map<String, Double> getFarmerEarningsMap() {
        return paymentDAO.findAll().stream()
                .filter(p -> p.getFarmerId() != null && !p.getFarmerId().trim().isEmpty())
                .collect(Collectors.groupingBy(
                        p -> p.getFarmerId().trim().toUpperCase(),
                        Collectors.summingDouble(Payment::getAmountPaid)
                ));
    }

    /**
     * Concept Demonstrated: Stream groupingBy, summingDouble, entrySet stream sorting with Comparator
     * Identifies the most demanded crops based on total ordered quantity.
     */
    public List<Map.Entry<String, Double>> getMostDemandedCrops() {
        Map<String, Double> cropDemand = orderDAO.findAll().stream()
                .filter(o -> "CONFIRMED".equalsIgnoreCase(o.getStatus()))
                .collect(Collectors.groupingBy(
                        Order::getCropName,
                        Collectors.summingDouble(Order::getRequestedQuantityKg)
                ));

        return cropDemand.entrySet().stream()
                .sorted(Map.Entry.<String, Double>comparingByValue(Comparator.reverseOrder()))
                .collect(Collectors.toList());
    }

    /**
     * Concept Demonstrated: Analytics calculation using Streams
     * Estimated quantity of food wastage prevented =
     * produce successfully prioritized and sold before expiration via FEFO +
     * produce preserved in functioning/evacuated cold storage.
     */
    public double getEstimatedWastagePreventedKg() {
        double soldKg = getTotalProduceSoldKg();
        double preservedInStorageKg = getTotalProduceAvailableKg();
        return soldKg + preservedInStorageKg;
    }

    /**
     * Prints a comprehensive terminal analytics dashboard.
     */
    public void printAnalyticsReport() {
        List<Farmer> farmers = farmerDAO.findAll();
        Map<String, Double> earningsMap = getFarmerEarningsMap();
        List<Map.Entry<String, Double>> topCrops = getMostDemandedCrops();

        System.out.println("\n================================================================================");
        System.out.println("                 AGROVAULT ANALYTICS & IMPACT REPORT");
        System.out.println("================================================================================");
        System.out.printf("  Total Available Produce in Storage   : %,10.1f kg%n", getTotalProduceAvailableKg());
        System.out.printf("  Total Bulk Orders Completed         : %,10d%n", getTotalOrdersCompleted());
        System.out.printf("  Total Produce Sold (FEFO Allocated) : %,10.1f kg%n", getTotalProduceSoldKg());
        System.out.printf("  Estimated Food Wastage Prevented    : %,10.1f kg%n", getEstimatedWastagePreventedKg());
        System.out.println("--------------------------------------------------------------------------------");
        System.out.println("  FARMER EARNINGS BREAKDOWN:");
        if (farmers.isEmpty()) {
            System.out.println("    No farmers registered.");
        } else {
            for (Farmer f : farmers) {
                String key = (f.getId() == null) ? "" : f.getId().trim().toUpperCase();
                double fromPayments = earningsMap.getOrDefault(key, 0.0);
                double earned = Math.max(fromPayments, f.getTotalEarnings());
                System.out.printf("    - [%s] %-18s (%-10s) : ₹ %,10.2f%n",
                        f.getId(), f.getName(), f.getLocation(), earned);
            }
        }
        System.out.println("--------------------------------------------------------------------------------");
        System.out.println("  MOST DEMANDED CROPS:");
        if (topCrops.isEmpty()) {
            System.out.println("    No completed orders yet.");
        } else {
            int rank = 1;
            for (Map.Entry<String, Double> entry : topCrops) {
                System.out.printf("    %d. %-15s : %,8.1f kg ordered%n", rank++, entry.getKey(), entry.getValue());
            }
        }
        System.out.println("================================================================================\n");
    }
}
