package main.reports;

import main.dao.FarmerDAO;
import main.dao.OrderAllocationDAO;
import main.dao.OrderDAO;
import main.dao.PaymentDAO;
import main.model.Farmer;
import main.model.Order;
import main.model.OrderAllocation;
import main.model.Payment;

import java.io.BufferedWriter;
import java.io.File;
import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Concepts Demonstrated: Java File Handling, I/O Streams (FileWriter, BufferedWriter, PrintWriter),
 * try-with-resources, Exception Handling.
 * Exports system analytics and records to CSV files.
 */
public class CsvExporter {

    private final FarmerDAO farmerDAO;
    private final OrderDAO orderDAO;
    private final OrderAllocationDAO allocationDAO;
    private final PaymentDAO paymentDAO;

    public CsvExporter(FarmerDAO farmerDAO, OrderDAO orderDAO, OrderAllocationDAO allocationDAO) {
        this(farmerDAO, orderDAO, allocationDAO, null);
    }

    public CsvExporter(FarmerDAO farmerDAO, OrderDAO orderDAO, OrderAllocationDAO allocationDAO, PaymentDAO paymentDAO) {
        this.farmerDAO = farmerDAO;
        this.orderDAO = orderDAO;
        this.allocationDAO = allocationDAO;
        this.paymentDAO = paymentDAO;
    }

    /**
     * Concept Demonstrated: File Handling (Writing CSV file with try-with-resources)
     * Exports all farmer earnings to a CSV spreadsheet.
     */
    public String exportFarmerEarningsCsv(String filePath) throws IOException {
        File file = new File(filePath);
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }

        List<Farmer> farmers = farmerDAO.findAll();
        Map<String, Double> earningsMap = (paymentDAO != null) ?
                paymentDAO.findAll().stream()
                        .filter(p -> p.getFarmerId() != null && !p.getFarmerId().trim().isEmpty())
                        .collect(Collectors.groupingBy(
                                p -> p.getFarmerId().trim().toUpperCase(),
                                Collectors.summingDouble(Payment::getAmountPaid)))
                : Collections.emptyMap();

        try (PrintWriter writer = new PrintWriter(new BufferedWriter(new FileWriter(file)))) {
            // Write CSV Header
            writer.println("Farmer_ID,Name,Phone,Location,Total_Earnings_INR");

            // Write Data Rows
            for (Farmer f : farmers) {
                String key = (f.getId() == null) ? "" : f.getId().trim().toUpperCase();
                double fromPayments = earningsMap.getOrDefault(key, 0.0);
                double earned = Math.max(fromPayments, f.getTotalEarnings());
                writer.printf("%s,\"%s\",\"%s\",\"%s\",%.2f%n",
                        escapeCsv(f.getId()),
                        escapeCsv(f.getName()),
                        escapeCsv(f.getPhone()),
                        escapeCsv(f.getLocation()),
                        earned);
            }
        }

        return file.getAbsolutePath();
    }

    /**
     * Concept Demonstrated: File Handling
     * Exports order details along with individual farmer allocations to a CSV spreadsheet.
     */
    public String exportOrderSummaryCsv(String filePath) throws IOException {
        File file = new File(filePath);
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) {
            parent.mkdirs();
        }

        List<Order> orders = orderDAO.findAll();
        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

        try (PrintWriter writer = new PrintWriter(new BufferedWriter(new FileWriter(file)))) {
            // Write CSV Header
            writer.println("Order_ID,Buyer_ID,Crop_Name,Requested_Qty_KG,Total_Amount_INR,Order_Date,Status,Allocation_ID,Farmer_ID,Batch_ID,Allocated_Qty_KG,Allocated_Amount_INR");

            for (Order o : orders) {
                List<OrderAllocation> allocations = allocationDAO.findByOrderId(o.getOrderId());
                if (allocations.isEmpty()) {
                    writer.printf("%s,%s,\"%s\",%.2f,%.2f,\"%s\",%s,,,,,%n",
                            escapeCsv(o.getOrderId()),
                            escapeCsv(o.getBuyerId()),
                            escapeCsv(o.getCropName()),
                            o.getRequestedQuantityKg(),
                            o.getTotalAmount(),
                            o.getOrderDate().format(dtf),
                            escapeCsv(o.getStatus()));
                } else {
                    for (OrderAllocation a : allocations) {
                        writer.printf("%s,%s,\"%s\",%.2f,%.2f,\"%s\",%s,%s,%s,%s,%.2f,%.2f%n",
                                escapeCsv(o.getOrderId()),
                                escapeCsv(o.getBuyerId()),
                                escapeCsv(o.getCropName()),
                                o.getRequestedQuantityKg(),
                                o.getTotalAmount(),
                                o.getOrderDate().format(dtf),
                                escapeCsv(o.getStatus()),
                                escapeCsv(a.getAllocationId()),
                                escapeCsv(a.getFarmerId()),
                                escapeCsv(a.getBatchId()),
                                a.getAllocatedQuantityKg(),
                                a.getAmount());
                    }
                }
            }
        }

        return file.getAbsolutePath();
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        return val.replace("\"", "\"\"");
    }
}
